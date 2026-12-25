/**
 * The load test against a real server (issue #88): `flagstone start` in its own process on this machine,
 * and the 60 takers of `load.ts` over WebSockets, in real time. It measures what simulated time cannot:
 * the server's CPU, memory and bandwidth. Linux only (it reads /proc). Never point it at a hosted server.
 *
 *   npx flagstone build
 *   node tests/load-server.ts [minutes, default 30] [server CPUs, default 0,1] [bots' CPUs, default 2,3]
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { type Bot, connectBot } from '@flagstone-engine/bots';
import { GameServer, openProject, SqliteStorage } from '@flagstone-engine/server';
import { playAll, prepare, TAKERS } from './load.ts';

const minutes = Number(process.argv[2] ?? 30);
const serverCpus = process.argv[3] ?? '0,1';
const botCpus = process.argv[4] ?? '2,3';
const game = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'barrowtakers-load-'));
const db = join(dir, 'load.db');
const PORT = 3988;

// A production server registers 10 accounts an hour from one address, so the 60 are made in its database first.
const opened = await openProject(game);
if (opened.project === null) throw new Error('The game does not load; run `npx flagstone validate`.');
const storage = new SqliteStorage({ path: db });
const seeder = new GameServer({ project: opened.project, scripts: opened.scripts, storage });
for (const name of TAKERS) {
  const r = await seeder.accounts.register({ username: name, password: `bot-${name}-password` }, '127.0.0.1', { rateLimit: false });
  if (!r.ok) throw new Error(`${name}: ${r.message}`);
}
seeder.close();
storage.close();

execFileSync('taskset', ['-a', '-cp', botCpus, String(process.pid)]);
const log: string[] = [];
const server: ChildProcess = spawn(
  'taskset',
  ['-c', serverCpus, process.execPath, join(game, 'node_modules/@flagstone-engine/cli/dist/bin.js'), 'start', game, '--port', String(PORT), '--db', db, '--seed', '88'],
  { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NODE_ENV: 'production' } },
);
let exited: number | null | undefined;
server.on('exit', (code) => {
  exited = code;
});
for (const out of [server.stdout, server.stderr]) out?.on('data', (d: Buffer) => log.push(...d.toString().split('\n').filter((l) => l !== '')));
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const url = `http://127.0.0.1:${PORT}`;
for (let i = 0; !(await fetch(`${url}/health`).then((r) => r.ok, () => false)); i++) {
  if (i > 60 || exited !== undefined) throw new Error(`The server did not start:\n${log.join('\n')}`);
  await sleep(500);
}

const { token } = JSON.parse(readFileSync(join(game, 'data', 'admin.json'), 'utf8')) as { token: string };
const admin = async <T>(what: 'command' | 'inspect', body: unknown): Promise<T> =>
  (await (await fetch(`${url}/admin/${what}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()) as T;

const pid = server.pid as number; // taskset becomes the server
const cpuSeconds = () => {
  const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1]?.split(' ') ?? [];
  return (Number(f[11]) + Number(f[12])) / 100;
};
const memory = (field: 'VmRSS' | 'VmHWM') => Number(new RegExp(`${field}:\\s+(\\d+)`).exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1]) / 1024;
/** Bytes over the loopback interface, TCP/IP headers and acknowledgements included, both ways. */
const loopback = () => Number(/lo:\s*(\d+)/.exec(readFileSync('/proc/net/dev', 'utf8'))?.[1]);

try {
  const idle = memory('VmRSS');
  const bots: Bot[] = [];
  for (const name of TAKERS) bots.push(await connectBot(url, { name }));
  const clock = { nextTick: () => sleep(50) };
  const host = { bots, clock, command: (line: string) => admin<{ ok: boolean; output: string }>('command', { line }) };
  await prepare(host);
  log.length = 0;
  const sent = () => bots.reduce((n, b) => n + b.bytesReceived, 0);
  const rows: { minute: number; p50: number; p99: number; max: number; cpu: number; rss: number; kbps: number; loKbps: number; entities: number; instances: number }[] = [];
  let over = false;
  const watch = (async () => {
    let [cpu, bytes, lo, at] = [cpuSeconds(), sent(), loopback(), performance.now()];
    for (let minute = 1; minute <= minutes && !over; minute++) {
      await sleep(at + 60_000 - performance.now());
      const { result: t } = await admin<{ result: { p50: number; p99: number; max: number } }>('inspect', { args: ['ticks'] });
      const { result: maps } = await admin<{ result: { entities: number }[] }>('inspect', { args: ['instances'] });
      const [cpu2, bytes2, lo2, at2] = [cpuSeconds(), sent(), loopback(), performance.now()];
      const s = (at2 - at) / 1000;
      const row = {
        minute, p50: t.p50, p99: t.p99, max: t.max,
        cpu: Math.round(((cpu2 - cpu) / s) * 100), rss: Math.round(memory('VmRSS')),
        kbps: Math.round(((bytes2 - bytes) * 8) / 1000 / s), loKbps: Math.round(((lo2 - lo) * 8) / 1000 / s),
        entities: maps.reduce((n, m) => n + m.entities, 0), instances: maps.length,
      };
      rows.push(row);
      console.log(JSON.stringify(row));
      [cpu, bytes, lo, at] = [cpu2, bytes2, lo2, at2];
    }
  })();
  // The takers wait on their own clock, which runs a little slow; stop on the wall clock's last minute or theirs, whichever is later.
  const played = await playAll(host, minutes * 60);
  await watch;
  over = true;
  const top = (f: (r: (typeof rows)[number]) => number) => Math.max(...rows.map(f));
  const mean = (f: (r: (typeof rows)[number]) => number) => Math.round(rows.reduce((n, r) => n + f(r), 0) / rows.length);
  console.log(JSON.stringify({ played, disconnected: bots.filter((b) => b.closedReason !== null).map((b) => `${b.name}: ${b.closedReason}`), serverExited: exited ?? null, log: log.filter((l) => !/-> ok|^\[chat\]/.test(l)) }));
  console.log(
    `worst minute's p99 ${top((r) => r.p99)} ms; CPU mean ${mean((r) => r.cpu)}%, worst minute ${top((r) => r.cpu)}% of one core; ` +
      `memory ${Math.round(idle)} MB idle, ${top((r) => r.rss)} MB at most by minute, ${Math.round(memory('VmHWM'))} MB peak; ` +
      `to the players mean ${mean((r) => r.kbps)} kbit/s, worst minute ${top((r) => r.kbps)} kbit/s in all; loopback both ways mean ${mean((r) => r.loKbps)} kbit/s`,
  );
  for (const b of bots) b.close();
} finally {
  server.kill('SIGTERM');
  for (let i = 0; i < 100 && exited === undefined; i++) await sleep(100);
  rmSync(dir, { recursive: true, force: true });
}
process.exit(0);
