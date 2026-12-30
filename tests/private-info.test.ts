import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { keptRules, parsePatch, repositories, type Piece } from '../tools/private-info.ts';

// Samples are put together here so that this file doesn't hold anything the check looks for.
const at = '@';
const page = `https://claude${'.ai'}/code/session${'_'}01${'a1B2'.repeat(6)}`;
const key = `gh${'p_'}${'a1B2'.repeat(9)}`;
const mail = `someone${at}mail.dev`;
const noreply = `1+x${at}users.noreply.github.com`;

const piece = (text: string, more: Partial<Piece> = {}): Piece => ({ place: 'f:1', text, ...more });

const root = fileURLToPath(new URL('..', import.meta.url));
const SHARED = join(root, '.github/privacy-check.mjs');
const OWN = join(root, 'tools/private-info.ts');
let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'private-info-'));
  execFileSync('git', ['init', '-q', '-b', 'main', dir]);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const base = () => ({ PATH: process.env.PATH, HOME: dir, GITHUB_REPOSITORY: 'own/game' });
function run(script: string, args: string[], env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8', env: { ...base(), ...env } });
  return { code: r.status, out: r.stdout + r.stderr };
}
/** The rules of the shared check that a text breaks. */
function shared(text: string, words = '') {
  writeFileSync(join(dir, 'text'), text);
  const { code, out } = run(SHARED, ['--text', 'text'], { PRIVATE_WORDS: words });
  const rules = [...out.matchAll(/ \[([\w-]+)\]$/gm)].map((m) => m[1]);
  expect(code, out).toBe(rules.length > 0 ? 1 : 0);
  return rules;
}

test('links, ids, keys, passwords and addresses are found', () => {
  expect(shared(page)).toEqual(['claude-link']);
  expect(shared(page.split('/').at(-1)!)).toEqual(['claude-link']);
  expect(shared(key)).toEqual(['key']);
  expect(shared(`-----BEGIN RSA ${'PRIVATE'} KEY-----`)).toEqual(['key']);
  expect(shared(`pass${'word'}: "hunter2hunter2"`)).toEqual(['key']);
  expect(shared(`https://me:${'secretpw'}${at}host/x`)).toEqual(['key']);
  expect(shared('see own/hidden#3')).toEqual(['private-repo']);
  expect(shared(mail)).toEqual(['email']);
});

test('ordinary text passes', () => {
  const ok = [
    `[Claude Code](https://claude${'.ai'}/code)`,
    'https://code.claude.com/docs/en/hooks',
    `Co-Authored-By: Claude <noreply${at}anthropic.com>`,
    `a${at}example.com, icon${at}2x.png, @flagstone-engine/cli@1.4.0, actions/checkout@v7`,
    "const token = ctx.flags.get('quest'); PRIVATE_WORDS: ${{ secrets.PRIVATE_WORDS }}",
  ];
  expect(shared(ok.join('\n'))).toEqual([]);
});

test('only what is new counts: a line moved or edited keeps what it had', () => {
  const link = 'own/hidden';
  const old = piece(link, { removed: true });
  expect(repositories([old, piece(`moved ${link}`)], 'own').size).toBe(0);
  expect(repositories([old, piece(link), piece(link)], 'own').size).toBe(1);
});

test('an address is found whatever stands around it', () => {
  for (const [before, after] of [['_', '_'], ['*', '*'], ['__', '__'], ['**', '**'], ['`', '`'], ['<', '>'], ['', '.'], ['', '-x']]) {
    expect(shared(`${before}${mail}${after}`), `${before} ${after}`).toEqual(['email']);
  }
});

test('what the shared check stopped finding is still found', () => {
  const kept = (text: string) => keptRules([piece(text)]).length;
  const repository = `private ${'repository'}`;
  const number = `${'issue'} 12`;
  expect(kept(`It is in a ${repository}. See ${number}`)).toBe(1);
  expect(kept(`Fixed in ${number}. It is in a ${repository}`)).toBe(1);
  expect(kept(`x ? '${'pass'}word' : 'hunter22'`)).toBe(1);
  expect(kept(`me${at}v2.mail.dev`)).toBe(1);
  expect(kept('actions/checkout@v7, see issue 12. The port stays private.')).toBe(0);
});

test('the private list can allow an address', () => {
  expect(shared(mail, `Zorbel\nallow-email: ${mail}\n`)).toEqual([]);
});

test('private words match in any case, and the report never holds the word', () => {
  const list = '# note\n\nZorb\nold (mill) co\n12 Mill-Lane\n';
  expect(shared("zorb's\nOld (Mill) Co\nat 12 mill-lane.", list)).toEqual(['private-word', 'private-word', 'private-word']);
  expect(shared('zorbelline', list)).toEqual([]);
  expect(run(SHARED, ['--text', 'text'], { PRIVATE_WORDS: 'zorbelline' }).out).not.toMatch(/zorb/i);
});

test('repositories are collected from links and from names under the owner', () => {
  const hub = `github${'.com'}`;
  const text = `https://${hub}/a/b.git, own/hidden#3, ${hub}/own/open/pull/1. path/own/not https://${hub}/user-attachments/assets/1`;
  expect([...repositories([piece(text)], 'own').keys()]).toEqual(['a/b', 'own/open', 'own/hidden']);
  expect(repositories([piece('own/hidden', { file: '.claude/settings.json' })], 'own').size).toBe(0);
});

test('a patch gives file names, line numbers and removed lines', () => {
  const patch = 'diff --git a/x.md b/x.md\n--- a/x.md\n+++ b/x.md\n@@ -3 +3,2 @@ head\n-old\n+++ plus\n+new\ndiff --git a/i.png b/i.png\nBinary files /dev/null and b/i.png differ\n';
  expect(parsePatch(patch, '').map((p) => [p.place, p.text, p.removed ?? false])).toEqual([
    ['a file name', 'x.md', false],
    ['', 'old', true],
    ['x.md:3', '++ plus', false],
    ['x.md:4', 'new', false],
    ['a file name', 'i.png', false],
  ]);
});

test('a whole pull request: finds a line a later commit removed, never prints it, and says when the list is missing', () => {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, env: { ...base(), ...person }, encoding: 'utf8' }).trim();
  let person = { GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: noreply, GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: noreply };
  const commit = (text: string, message: string) => {
    writeFileSync(join(dir, 'a.md'), text);
    git('add', 'a.md');
    git('commit', '-qm', message);
  };
  commit(`${page} ${mail}\n`, 'start');
  const start = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('checkout', '-qb', 'work');
  const check = (script: string, body: string, list = '') => {
    const repo = { full_name: 'own/game' };
    const pr = { title: 't', body, base: { ref: 'main', sha: start, repo }, head: { ref: 'work', sha: git('rev-parse', 'HEAD'), repo } };
    writeFileSync(join(dir, 'event.json'), JSON.stringify({ pull_request: pr }));
    return run(script, [], { GITHUB_ACTIONS: 'true', GITHUB_EVENT_PATH: join(dir, 'event.json'), PRIVATE_WORDS: list, GITHUB_TOKEN: 'none', GITHUB_API_URL: 'http://127.0.0.1:9' });
  };

  commit(`${page} ${mail}\nfine\n`, 'add a line');
  expect(check(SHARED, 'ok')).toMatchObject({ code: 0, out: expect.stringContaining('NOT checked') });
  expect(check(SHARED, 'ok', 'Zorbel')).toMatchObject({ code: 0, out: expect.stringContaining('read 1 word(s)') });
  expect(check(SHARED, page).out).toContain('the description, line 1: a private claude.ai link or id');
  expect(check(OWN, 'ok').code).toBe(0);
  expect(check(SHARED, mail).out).toContain('the description, line 1: an email address');
  // Nobody answers at that address, and no answer is not a pass.
  expect(check(OWN, 'see own/hidden')).toMatchObject({ code: 1, out: expect.stringContaining("did not answer for (run the check again), in the pull request's description") });

  commit(`${page} ${mail}\n${key} next${mail}\nZorbel own/hidden\n`, 'slip');
  commit(`${page} ${mail}\n`, 'take it out');
  const found = check(SHARED, 'ok', 'Zorbel');
  expect(found).toMatchObject({ code: 1, out: expect.stringMatching(/a\.md, line 2: a key[^]*a\.md, line 2: an email address[^]*a\.md, line 3: private word, entry 1/) });
  expect(found.out).not.toContain(key);
  expect(found.out).not.toMatch(/zorbel/i);
  const own = check(OWN, 'ok');
  expect(own).toMatchObject({ code: 1, out: expect.stringContaining('in a.md:3 in commit') });
  expect(own.out).not.toContain('hidden');
  expect(found.out).not.toContain(mail);

  // Commits may use only a no-reply address or one the list allows.
  git('reset', '-q', '--hard', start);
  person = { ...person, GIT_AUTHOR_EMAIL: mail };
  commit('fine\n', 'from another address');
  expect(check(SHARED, 'ok')).toMatchObject({ code: 1, out: expect.stringContaining('the author address is not') });
  expect(check(SHARED, 'ok', `Zorbel\nallow-email: ${mail}`).code).toBe(0);
  person = { ...person, GIT_AUTHOR_EMAIL: `noreply${at}anthropic.com` };
  commit('fine too\n', 'from another no-reply address');
  expect(check(SHARED, 'ok', `Zorbel\nallow-email: ${mail}`).code).toBe(1);
}, 30_000);
