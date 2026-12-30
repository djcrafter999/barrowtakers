/**
 * Looks for private information in what a pull request adds (CLAUDE.md, "Public repository").
 * It never prints what it found: workflow logs are public.
 *
 *   node tools/private-info.ts [patterns|words]              in the workflow, from the event file
 *   node tools/private-info.ts --words <file> [--text <file>] on your own machine, before a push:
 *     HEAD against origin/main, plus a file holding the pull request's title and description
 *
 * `patterns` needs no list. `words` compares with the owner's private word list, which is never in the repository.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

/** Commits and pull requests made before the rules existed are not judged. */
export const SINCE = '2026-12-30T07:04:00Z';

export interface Piece {
  /** Where the text is, for the report. Never the text itself. */
  place: string;
  /** The same without a file or line: the private list's findings must not point at a word. */
  area: string;
  file?: string;
  text: string;
  /** A line taken away: it cancels the same match added elsewhere in the same change. */
  removed?: boolean;
}
export interface Identity { place: string; name: string; email: string }
export interface Finding { rule: string; place: string }

const RULES: [rule: string, pattern: RegExp][] = [
  ['a link to a claude.ai page', /claude\.ai\/(?!code(?![\w/?#-]))[\w?#-][^\s)"'>\]]*/gi],
  ['a session, project or thread id', /\b(?:session|cse|chan|cmsg)_[0-9A-Za-z]{20,}/g],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY/g],
  ['an access key or token', /\b(?:gh[pousr]_[0-9A-Za-z]{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|npm_[0-9A-Za-z]{30,}|sk-[\w-]{20,}|[sr]k_live_\w{16,}|xox[a-z]-[\w-]{10,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]+)/g],
  ['a password or secret', /(?:password|passwd|secret|token|api_?key)["']?\s*[:=]\s*["'](?=[^"']*\d)[^\s"']{12,}["']/gi],
  ['a password in a link', /\b[a-z]+:\/\/[^\s/:@]+:[^\s/@${}]+@/gi],
];
const EMAIL = /[\w.+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi;
const PUBLIC_EMAIL = /^(?:.+@users\.noreply\.github\.com|noreply@(?:github|anthropic)\.com|git@github\.com|.+@example\.(?:com|org|net)|.+\.(?:png|jpe?g|gif|webp|ogg|svg|json|[mc]?[jt]s))$/i;
const COMMIT_EMAIL = /^(?:.+@users\.noreply\.github\.com|noreply@github\.com)$/i;

/** One entry a line, `#` for a comment. `allow-address: <address>` permits an address on commits. */
export function parseList(text: string): { words: RegExp[]; addresses: string[] } {
  const words: RegExp[] = [];
  const addresses: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    const allowed = /^allow-address:\s*(.+)$/i.exec(line);
    if (allowed) addresses.push(allowed[1]!.toLowerCase());
    // Plain text, not a regular expression: a bad one would be quoted in the error.
    else words.push(new RegExp(`(?<![\\p{L}\\p{N}])${line.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'));
  }
  return { words, addresses };
}

/** Matches that `pieces` add, after taking off the ones they remove. */
function added(pieces: Piece[], find: (text: string) => string[]): Piece[] {
  const gone = new Map<string, number>();
  for (const p of pieces) if (p.removed) for (const m of find(p.text)) gone.set(m, (gone.get(m) ?? 0) + 1);
  const out: Piece[] = [];
  for (const p of pieces) {
    if (p.removed) continue;
    for (const m of find(p.text)) {
      const left = gone.get(m) ?? 0;
      if (left > 0) gone.set(m, left - 1);
      else out.push(p);
    }
  }
  return out;
}

const all = (pattern: RegExp) => (text: string) => [...text.matchAll(pattern)].map((m) => m[0]);

export function checkPatterns(pieces: Piece[], addresses: string[] = []): Finding[] {
  const found = RULES.flatMap(([rule, pattern]) => added(pieces, all(pattern)).map((p) => ({ rule, place: p.place })));
  const emails = (t: string) => all(EMAIL)(t).filter((e) => !PUBLIC_EMAIL.test(e) && !addresses.includes(e.toLowerCase()));
  return [...found, ...added(pieces, emails).map((p) => ({ rule: 'an email address', place: p.place }))];
}

export function checkIdentities(people: Identity[], addresses: string[] = []): Finding[] {
  return people
    .filter((p) => !COMMIT_EMAIL.test(p.email) && !addresses.includes(p.email.toLowerCase()))
    .map((p) => ({ rule: "an address other than GitHub's no-reply one", place: p.place }));
}

export function checkWords(pieces: Piece[], words: RegExp[]): Finding[] {
  return words.flatMap((w) => added(pieces, all(w)).map((p) => ({ rule: 'an entry of the private word list', place: p.area })));
}

/** GitHub repositories named in what is added, with where: `owner/name` of links, and bare names under `owner`. */
export function repositories(pieces: Piece[], owner: string): Map<string, string> {
  const own = new RegExp(`(?<![\\w./-])${owner}/([\\w.-]+)`, 'gi');
  const find = (text: string) => [
    ...[...text.matchAll(/github(?:usercontent)?\.com[/:](?!(?:apps|orgs|settings|sponsors|user-attachments)\/)([\w-]+)\/([\w.-]+)/gi)].map((m) => `${m[1]}/${m[2]}`),
    ...[...text.matchAll(own)].map((m) => `${owner}/${m[1]}`),
  ].map((r) => r.replace(/\.git$|\.+$/, '').toLowerCase());
  // The plugin setting may name the plugin's repository.
  const judged = pieces.filter((p) => p.file !== '.claude/settings.json');
  const out = new Map<string, string>();
  for (const p of judged) if (!p.removed) for (const r of find(p.text)) if (added(judged, (t) => find(t).filter((x) => x === r)).length > 0) out.set(r, out.get(r) ?? p.place);
  return out;
}

/** The added and removed lines of a `git` patch made with `-U0`. */
export function parsePatch(patch: string, where: string): Piece[] {
  const out: Piece[] = [];
  const area = 'the changed files';
  let file = '';
  let line = 0;
  let header = true;
  for (const l of patch.split('\n')) {
    if (l.startsWith('diff --git ')) {
      header = true;
      file = '';
      continue;
    }
    const hunk = /^@@ -\S+ \+(\d+)/.exec(l);
    if (hunk) {
      header = false;
      line = Number(hunk[1]);
    } else if (header) {
      // Names, of renamed and binary files too.
      const name = /^(?:\+\+\+ b\/|rename to |Binary files .* and b\/)(.+?)(?: differ)?\t?$/.exec(l);
      if (name && name[1] !== file) {
        file = name[1]!;
        out.push({ place: `a file name${where}`, area, file, text: file });
      }
    } else if (l.startsWith('+')) {
      out.push({ place: `${file}:${line}${where}`, area, file, text: l.slice(1) });
      line += 1;
    } else if (l.startsWith('-')) out.push({ place: '', area, file, text: l.slice(1), removed: true });
  }
  return out;
}

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'core.quotepath=off', ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });

/** Everything `base..head` adds, one group for each commit so that a line taken out later still counts. */
export function readCommits(base: string, head: string): { groups: Piece[][]; people: Identity[]; skipped: number } {
  const groups: Piece[][] = [];
  const people: Identity[] = [];
  let skipped = 0;
  for (const sha of git('rev-list', '--reverse', `${base}..${head}`).split('\n').filter(Boolean)) {
    const [when, an, ae, cn, ce, ...message] = git('show', '-s', '--format=%cI%x00%an%x00%ae%x00%cn%x00%ce%x00%B', sha).split('\0');
    if (Date.parse(when!) < Date.parse(SINCE)) {
      skipped += 1;
      continue;
    }
    const at = `commit ${sha.slice(0, 7)}`;
    people.push({ place: `the author of ${at}`, name: an!, email: ae! }, { place: `the committer of ${at}`, name: cn!, email: ce! });
    groups.push([{ place: `the message of ${at}`, area: 'a commit message', text: message.join('\0') }]);
    groups.push([{ place: `the author or committer name of ${at}`, area: 'a commit author or committer', text: `${an}\n${cn}` }]);
    // A merge shows only what its author changed by hand.
    groups.push(parsePatch(git('show', '--format=', '--no-color', '--no-ext-diff', '--no-textconv', '--diff-merges=remerge', '-U0', '-M', '--src-prefix=a/', '--dst-prefix=b/', sha), ` in ${at}`));
  }
  return { groups, people, skipped };
}

/** 'unknown' when GitHub gave no clear answer. */
async function isPublic(repository: string, token: string): Promise<boolean | 'unknown'> {
  try {
    const r = await fetch(`https://api.github.com/repos/${repository}`, { headers: { authorization: `Bearer ${token}`, 'user-agent': 'private-info-check' } });
    if (r.status === 404) return false;
    return r.ok ? ((await r.json()) as { private: boolean }).private === false : 'unknown';
  } catch {
    return 'unknown';
  }
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { words: { type: 'string' }, text: { type: 'string' }, base: { type: 'string' } } });
  const part = positionals[0] ?? 'both';
  if (!['patterns', 'words', 'both'].includes(part)) throw new Error('usage');
  const list = parseList(values.words !== undefined ? readFileSync(values.words, 'utf8') : (process.env.PRIVATE_WORDS ?? ''));
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const pr = eventPath ? JSON.parse(readFileSync(eventPath, 'utf8')).pull_request : undefined;

  const { groups, people, skipped } = readCommits(values.base ?? (pr ? `origin/${pr.base.ref}` : 'origin/main'), pr ? pr.head.sha : 'HEAD');
  if (skipped > 0) console.log(`Not judged: ${skipped} commit(s) from before ${SINCE}.`);
  const say = (place: string, text: string) => groups.push([{ place, area: place, text }]);
  say('the branch name', pr ? pr.head.ref : git('branch', '--show-current'));
  if (values.text !== undefined) say('the title or description', readFileSync(values.text, 'utf8'));
  if (pr && Date.parse(pr.created_at) < Date.parse(SINCE)) console.log(`Not judged: the title and description, because the pull request was opened before ${SINCE}.`);
  else if (pr) {
    say("the pull request's title", pr.title);
    say("the pull request's description", pr.body ?? '');
  }

  const found: Finding[] = [];
  if (part !== 'words') {
    found.push(...checkIdentities(people, list.addresses), ...groups.flatMap((g) => checkPatterns(g, list.addresses)));
    const token = process.env.GITHUB_TOKEN;
    const slug = process.env.GITHUB_REPOSITORY ?? 'djcrafter999/barrowtakers';
    const named = new Map(groups.flatMap((g) => [...repositories(g, slug.split('/')[0]!)]));
    named.delete(slug.toLowerCase());
    if (!token) console.log(`NOT CHECKED here: whether ${named.size} linked repositories are public. The workflow checks it.`);
    else for (const [repository, place] of named) {
      const answer = await isPublic(repository, token);
      if (answer !== true) found.push({ rule: answer === false ? 'a repository that is not public' : 'a repository GitHub did not answer for (run the check again)', place });
    }
    console.log('Checked: addresses, links, ids, keys and passwords.');
  }
  if (part !== 'patterns') {
    if (list.words.length === 0) {
      console.log('::error title=Private words NOT CHECKED::The private word list is missing or empty.');
      return 1;
    }
    found.push(...groups.flatMap((g) => checkWords(g, list.words)));
    console.log('Checked: the private word list.');
  }
  for (const line of new Set(found.map((f) => `Private information: ${f.rule}, in ${f.place}.`))) console.log(`::error::${line.replace(/[\r\n%]/g, ' ')}`);
  console.log(found.length === 0 ? 'Nothing private found.' : 'What matched is not shown, because this log is public. See "Public repository" in CLAUDE.md.');
  return found.length === 0 ? 0 : 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // An error's own message can quote its input, so it isn't printed.
  process.exitCode = await main().catch((e: unknown) => {
    console.log(`::error::The private information check could not run (${e instanceof Error ? e.name : 'unknown error'}).`);
    return 2;
  });
}
