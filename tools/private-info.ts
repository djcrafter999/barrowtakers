/**
 * The one check that the shared privacy check (.github/privacy-check.mjs) doesn't make: whether the GitHub
 * repositories of any owner that a pull request links to are public.
 * It never prints what it found: workflow logs are public.
 *
 *   node tools/private-info.ts    in the workflow, from the event
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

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
  const { GITHUB_EVENT_PATH: event, GITHUB_TOKEN: token, GITHUB_REPOSITORY: slug } = process.env;
  // Only the workflow's token can tell: it sees no private repository but this one.
  if (!event || !token || !slug) throw new Error('needs a workflow');
  const pr = JSON.parse(readFileSync(event, 'utf8')).pull_request;
  const groups = readCommits(`origin/${pr.base.ref}`, pr.head.sha);
  groups.push([{ place: "the pull request's title", text: pr.title }], [{ place: "the pull request's description", text: pr.body ?? '' }]);

  const named = new Map(groups.flatMap((g) => [...repositories(g, slug.split('/')[0]!)]));
  named.delete(slug.toLowerCase());
  const found: Finding[] = [];
  for (const [repository, place] of named) {
    const answer = await isPublic(repository, token);
    if (answer !== true) found.push({ rule: answer === false ? 'a repository that is not public' : 'a repository GitHub did not answer for (run the check again)', place });
  }
  for (const line of new Set(found.map((f) => `Private information: ${f.rule}, in ${f.place}.`))) console.log(`::error::${line.replace(/[\r\n%]/g, ' ')}`);
  console.log(found.length === 0 ? `Asked GitHub about ${named.size} linked repositories: all are public.` : 'What matched is not shown, because this log is public. See "Public repository" in CLAUDE.md.');
  return found.length === 0 ? 0 : 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // An error's own message can quote its input, so it isn't printed.
  process.exitCode = await main().catch((e: unknown) => {
    console.log(`::error::The linked repositories check could not run (${e instanceof Error ? e.name : 'unknown error'}).`);
    return 2;
  });
}
