/**
 * What the shared privacy check (.github/privacy-check.mjs) doesn't do: ask GitHub whether the repositories of any
 * owner that a pull request links to are public, and find the few things that an older version of it found.
 * It never prints what it found: workflow logs are public.
 *
 *   node tools/private-info.ts                  in the workflow, from the event; elsewhere HEAD against origin/main,
 *                                               without asking GitHub
 *   node tools/private-info.ts --text <file>    a text before you post it
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export interface Piece {
  /** Where the text is, for the report. Never the text itself. */
  place: string;
  file?: string;
  text: string;
  /** A line taken away: it cancels the same match added elsewhere in the same change. */
  removed?: boolean;
}
export interface Finding { rule: string; place: string }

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

/** Rules of the shared check's version 0.20.0 that 0.20.3 narrowed. Dropping one loosens the check. */
const KEPT: [rule: string, pattern: RegExp][] = [
  ["a private repository's issue number, also one sentence away", /\b(?:issue|pull request|PR)s?\s+#?\d+\b[^\n]{0,60}\bprivate\s+(?:[\w-]+\s+){0,2}repo(?:sitory|sitories|s)?\b|\bprivate\s+(?:[\w-]+\s+){0,2}repo(?:sitory)?(?:'s)?\b[^\n]{0,40}(?:\s#\d+|\b(?:issue|pull request|PR)s?\s+#?\d+)\b/gi],
  ['a short password, also in a choice between two values', /(["']?)(?<![\w-])\w*(?:password|passwd|api[_-]?key|access[_-]?(?:key|token)|auth[_-]?token|client[_-]?secret)\1\s*[:=]\s*(["'])(?![$<{%])[^"'\s]{6,}\2/gi],
  ['an email address, also at a domain that starts like a version', /[\w.+-]+@v\d+\.(?:[a-z0-9-]+\.)*[a-z]{2,}/gi],
];
export const keptRules = (pieces: Piece[]): Finding[] =>
  KEPT.flatMap(([rule, pattern]) => added(pieces, (text) => [...text.matchAll(pattern)].map((m) => m[0])).map((p) => ({ rule, place: p.place })));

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
        out.push({ place: `a file name${where}`, file, text: file });
      }
    } else if (l.startsWith('+')) {
      out.push({ place: `${file}:${line}${where}`, file, text: l.slice(1) });
      line += 1;
    } else if (l.startsWith('-')) out.push({ place: '', file, text: l.slice(1), removed: true });
  }
  return out;
}

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'core.quotepath=off', ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });

/** Everything `base..head` adds, one group for each commit so that a line taken out later still counts. */
export function readCommits(base: string, head: string): Piece[][] {
  return git('rev-list', '--reverse', `${base}..${head}`).split('\n').filter(Boolean).flatMap((sha) => {
    const at = `commit ${sha.slice(0, 7)}`;
    return [
      [{ place: `the message of ${at}`, text: git('show', '-s', '--format=%B', sha) }],
      // A merge shows only what its author changed by hand.
      parsePatch(git('show', '--format=', '--no-color', '--no-ext-diff', '--no-textconv', '--diff-merges=remerge', '-U0', '-M', '--src-prefix=a/', '--dst-prefix=b/', sha), ` in ${at}`),
    ];
  });
}

/** 'unknown' when GitHub gave no clear answer. */
async function isPublic(repository: string, token: string): Promise<boolean | 'unknown'> {
  try {
    const r = await fetch(`${process.env.GITHUB_API_URL ?? 'https://api.github.com'}/repos/${repository}`, { headers: { authorization: `Bearer ${token}`, 'user-agent': 'private-info-check' } });
    if (r.status === 404) return false;
    return r.ok ? ((await r.json()) as { private: boolean }).private === false : 'unknown';
  } catch {
    return 'unknown';
  }
}

async function main(): Promise<number> {
  const { values } = parseArgs({ options: { text: { type: 'string' } } });
  const { GITHUB_EVENT_PATH: event, GITHUB_TOKEN: token, GITHUB_REPOSITORY: slug } = process.env;
  const groups: Piece[][] = [];
  if (values.text !== undefined) groups.push([{ place: 'the text', text: readFileSync(values.text, 'utf8') }]);
  else if (event) {
    const pr = JSON.parse(readFileSync(event, 'utf8')).pull_request;
    groups.push(...readCommits(`origin/${pr.base.ref}`, pr.head.sha));
    groups.push([{ place: "the pull request's title", text: pr.title }], [{ place: "the pull request's description", text: pr.body ?? '' }]);
  } else groups.push(...readCommits('origin/main', 'HEAD'));

  const found = groups.flatMap(keptRules);
  // Only the workflow's token can tell what is public: it sees no private repository but this one.
  if (event && (!token || !slug)) throw new Error('no token');
  const asked = event && token && slug ? await askGitHub(groups, token, slug, found) : undefined;
  for (const line of new Set(found.map((f) => `Private information: ${f.rule}, in ${f.place}.`))) console.log(`::error::${line.replace(/[\r\n%]/g, ' ')}`);
  if (asked === undefined) console.log('NOT CHECKED here: whether linked repositories are public. The workflow checks it.');
  else console.log(`Asked GitHub about ${asked} linked repositories.`);
  console.log(found.length === 0 ? 'Nothing private found.' : 'What matched is not shown, because this log is public. See "Public repository" in CLAUDE.md.');
  return found.length === 0 ? 0 : 1;
}

/** Adds each linked repository that isn't public to `found`, and returns how many there were. */
async function askGitHub(groups: Piece[][], token: string, slug: string, found: Finding[]): Promise<number> {
  const named = new Map(groups.flatMap((g) => [...repositories(g, slug.split('/')[0]!)]));
  named.delete(slug.toLowerCase());
  for (const [repository, place] of named) {
    const answer = await isPublic(repository, token);
    if (answer !== true) found.push({ rule: answer === false ? 'a repository that is not public' : 'a repository GitHub did not answer for (run the check again)', place });
  }
  return named.size;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // An error's own message can quote its input, so it isn't printed.
  process.exitCode = await main().catch((e: unknown) => {
    console.log(`::error::This check could not run (${e instanceof Error ? e.name : 'unknown error'}).`);
    return 2;
  });
}
