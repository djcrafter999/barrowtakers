/**
 * Two checks that the shared privacy check (.github/privacy-check.mjs) doesn't make, over what a pull request adds:
 * email addresses in text, and links to GitHub repositories of any owner that aren't public.
 * It never prints what it found: workflow logs are public.
 *
 *   node tools/private-info.ts [--text <file>]    HEAD against origin/main, and a file holding the pull request's
 *                                                 title and description. In the workflow both come from the event.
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

const EMAIL = /[\w.+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi;
const PUBLIC_EMAIL = /^(?:.+@users\.noreply\.github\.com|noreply@(?:github|anthropic)\.com|git@github\.com|.+@example\.(?:com|org|net)|.+\.(?:png|jpe?g|gif|webp|ogg|svg|json|[mc]?[jt]s))$/i;

/** The addresses that the private list allows, on its `allow-email: <address>` lines. */
export const allowedAddresses = (list: string) => [...list.matchAll(/^\s*allow-email:\s*(\S+)/gim)].map((m) => m[1]!.toLowerCase());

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

export function checkEmails(pieces: Piece[], addresses: string[] = []): Finding[] {
  const find = (text: string) => [...text.matchAll(EMAIL)].map((m) => m[0]).filter((e) => !PUBLIC_EMAIL.test(e) && !addresses.includes(e.toLowerCase()));
  return added(pieces, find).map((p) => ({ rule: 'an email address', place: p.place }));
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
    const r = await fetch(`https://api.github.com/repos/${repository}`, { headers: { authorization: `Bearer ${token}`, 'user-agent': 'private-info-check' } });
    if (r.status === 404) return false;
    return r.ok ? ((await r.json()) as { private: boolean }).private === false : 'unknown';
  } catch {
    return 'unknown';
  }
}

async function main(): Promise<number> {
  const { values } = parseArgs({ options: { text: { type: 'string' } } });
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const pr = eventPath ? JSON.parse(readFileSync(eventPath, 'utf8')).pull_request : undefined;

  const groups = readCommits(pr ? `origin/${pr.base.ref}` : 'origin/main', pr ? pr.head.sha : 'HEAD');
  const say = (place: string, text: string) => groups.push([{ place, text }]);
  if (values.text !== undefined) say('the title or description', readFileSync(values.text, 'utf8'));
  if (pr) {
    say('the branch name', pr.head.ref);
    say("the pull request's title", pr.title);
    say("the pull request's description", pr.body ?? '');
  }

  const addresses = allowedAddresses(process.env.PRIVATE_WORDS ?? '');
  const found = groups.flatMap((g) => checkEmails(g, addresses));
  const slug = process.env.GITHUB_REPOSITORY ?? 'djcrafter999/barrowtakers';
  const named = new Map(groups.flatMap((g) => [...repositories(g, slug.split('/')[0]!)]));
  named.delete(slug.toLowerCase());
  // Only the workflow's token can tell: it sees no private repository but this one.
  const token = pr ? process.env.GITHUB_TOKEN : undefined;
  if (!token) console.log(`NOT CHECKED here: whether ${named.size} linked repositories are public. The workflow checks it.`);
  else for (const [repository, place] of named) {
    const answer = await isPublic(repository, token);
    if (answer !== true) found.push({ rule: answer === false ? 'a repository that is not public' : 'a repository GitHub did not answer for (run the check again)', place });
  }
  for (const line of new Set(found.map((f) => `Private information: ${f.rule}, in ${f.place}.`))) console.log(`::error::${line.replace(/[\r\n%]/g, ' ')}`);
  console.log(found.length === 0 ? 'Email addresses and linked repositories: nothing private found.' : 'What matched is not shown, because this log is public. See "Public repository" in CLAUDE.md.');
  return found.length === 0 ? 0 : 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // An error's own message can quote its input, so it isn't printed.
  process.exitCode = await main().catch((e: unknown) => {
    console.log(`::error::The private information check could not run (${e instanceof Error ? e.name : 'unknown error'}).`);
    return 2;
  });
}
