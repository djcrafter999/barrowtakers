import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test } from 'vitest';
import { checkIdentities, checkPatterns, checkWords, parseList, parsePatch, repositories, type Piece } from '../tools/private-info.ts';

// Samples are put together here so that this file doesn't hold anything the check looks for.
const at = '@';
const page = `https://claude${'.ai'}/code/session${'_'}${'a1B2'.repeat(6)}`;
const key = `gh${'p_'}${'a1B2'.repeat(9)}`;
const mail = `someone${at}mail.test`;
const noreply = `1+x${at}users.noreply.github.com`;

const piece = (text: string, more: Partial<Piece> = {}): Piece => ({ place: 'f:1', area: 'files', text, ...more });
const rules = (text: string) => checkPatterns([piece(text)]).map((f) => f.rule);

test('links, ids, keys, passwords and addresses are found', () => {
  expect(rules(page)).toEqual(['a link to a claude.ai page', 'a session, project or thread id']);
  expect(rules(key)).toEqual(['an access key or token']);
  expect(rules(`-----BEGIN RSA ${'PRIVATE'} KEY-----`)).toEqual(['a private key']);
  expect(rules(`pass${'word'}: "hunter2hunter2"`)).toEqual(['a password or secret']);
  expect(rules(`https://me:${'pw'}${at}host/x`)).toEqual(['a password in a link']);
  expect(rules(mail)).toEqual(['an email address']);
});

test('ordinary text passes', () => {
  for (const ok of [
    `[Claude Code](https://claude${'.ai'}/code)`,
    'https://code.claude.com/docs/en/hooks',
    `Co-Authored-By: Claude <noreply${at}anthropic.com>`,
    `a${at}example.com, icon${at}2x.png, @flagstone-engine/cli@1.4.0, actions/checkout@v7`,
    "const token = ctx.flags.get('quest'); PRIVATE_WORDS: ${{ secrets.PRIVATE_WORDS }}",
  ]) expect(rules(ok), ok).toEqual([]);
});

test('only what is new counts: a line moved or edited keeps what it had', () => {
  const old = piece(page, { removed: true });
  expect(checkPatterns([old, piece(`moved ${page}`)])).toEqual([]);
  expect(checkPatterns([old, piece(page), piece(page)])).toHaveLength(2); // the link and its id, once
});

test('commits may use only a no-reply address or one the list allows', () => {
  const who = [noreply, `noreply${at}github.com`, mail, `noreply${at}anthropic.com`].map((email) => ({ place: email, name: 'x', email }));
  expect(checkIdentities(who).map((f) => f.place)).toEqual([mail, `noreply${at}anthropic.com`]);
  expect(checkIdentities(who.slice(0, 3), parseList(`allow-address: ${mail}`).addresses)).toEqual([]);
});

test('private words match whole words in any case, and the report names neither word nor file', () => {
  const { words } = parseList('# note\n\nZorbel\nold (mill) co\n12 Mill-Lane\n');
  expect(words).toHaveLength(3);
  expect(checkWords([piece('at 12 mill-lane.')], words)).toHaveLength(1);
  expect(checkWords([piece("zorbel's Old (Mill) Co")], words)).toEqual([
    { rule: 'an entry of the private word list', place: 'files' },
    { rule: 'an entry of the private word list', place: 'files' },
  ]);
  expect(checkWords([piece('zorbelline')], words)).toEqual([]);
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

let dir = '';
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('a whole pull request: finds a line a later commit removed, never prints it, and says when the list is missing', () => {
  dir = mkdtempSync(join(tmpdir(), 'private-info-'));
  const script = fileURLToPath(new URL('../tools/private-info.ts', import.meta.url));
  const env = { PATH: process.env.PATH, HOME: dir, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: noreply, GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: noreply };
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, env, encoding: 'utf8' }).trim();
  const commit = (text: string, message: string, date = '2027-01-02T00:00:00Z') => {
    writeFileSync(join(dir, 'a.md'), text);
    git('add', 'a.md');
    execFileSync('git', ['commit', '-qm', message], { cwd: dir, env: { ...env, GIT_COMMITTER_DATE: date } });
  };
  git('init', '-q', '-b', 'main');
  commit(`${page}\n`, 'start');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('checkout', '-qb', 'work');
  const run = (part: string, body: string, list = '') => {
    const pr = { title: 't', body, created_at: '2027-01-02T00:00:00Z', base: { ref: 'main' }, head: { ref: 'work', sha: git('rev-parse', 'HEAD') } };
    writeFileSync(join(dir, 'event.json'), JSON.stringify({ pull_request: pr }));
    const r = spawnSync(process.execPath, [script, part], { cwd: dir, encoding: 'utf8', env: { ...env, GITHUB_EVENT_PATH: join(dir, 'event.json'), PRIVATE_WORDS: list } });
    return { code: r.status, out: r.stdout + r.stderr };
  };

  commit(`${page}\nfine\n`, 'old', '2026-12-01T00:00:00Z');
  commit(`${page}\nfine too\n`, 'add a line');
  expect(run('patterns', 'ok')).toMatchObject({ code: 0, out: expect.stringContaining('Not judged: 1 commit(s)') });
  expect(run('patterns', page).out).toContain("a link to a claude.ai page, in the pull request's description");
  expect(run('words', 'ok')).toMatchObject({ code: 1, out: expect.stringContaining('NOT CHECKED') });
  expect(run('words', 'ok', 'Zorbel').code).toBe(0);

  commit(`${page}\n${key} Zorbel\n`, 'slip');
  commit(`${page}\n`, 'take it out');
  const keys = run('patterns', 'ok');
  expect(keys).toMatchObject({ code: 1, out: expect.stringContaining('an access key or token, in a.md:2 in commit') });
  expect(keys.out).not.toContain(key);
  const words = run('words', 'ok', 'Zorbel');
  expect(words).toMatchObject({ code: 1, out: expect.stringContaining('private word list, in the changed files') });
  expect(words.out).not.toMatch(/zorbel|a\.md/i);
}, 30_000);
