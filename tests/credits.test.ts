import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const content = join(root, 'content');
const ASSET = /\.(png|jpe?g|webp|gif|ogg|wav|mp3|m4a|flac)$/i;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : ASSET.test(n) ? [relative(content, p)] : [];
  });
}

/** `sounds/{a,b}_*.ogg` -> regexes; each backticked path in the "Files in content/" column of a CREDITS.md row. */
function patterns(): RegExp[] {
  const out: RegExp[] = [];
  for (const line of readFileSync(join(root, 'CREDITS.md'), 'utf8').split('\n')) {
    const cells = line.split('|');
    if (cells.length < 5 || !line.startsWith('| ') || cells[1]?.trim() === 'What') continue;
    for (const [, path] of (cells[2] ?? '').matchAll(/`([^`]+)`/g)) {
      const expand = (p: string): string[] => {
        const m = /\{([^{}]*)\}/.exec(p);
        return m === null ? [p] : m[1]!.split(',').flatMap((alt) => expand(p.slice(0, m.index) + alt + p.slice(m.index + m[0].length)));
      };
      for (const p of expand(path!)) out.push(new RegExp(`^${p.replace(/[.+?^$()[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`));
    }
  }
  return out;
}

test('CREDITS.md lists every art and sound file under content/ with its source and license (#84)', () => {
  const all = files(content);
  expect(all.length).toBeGreaterThan(100);
  const pats = patterns();
  const missing = all.filter((f) => !pats.some((p) => p.test(f.replaceAll('\\', '/'))));
  expect(missing).toEqual([]);
  // And no row names a file that is not there.
  const stale = pats.filter((p) => !all.some((f) => p.test(f.replaceAll('\\', '/'))));
  expect(stale.map(String)).toEqual([]);
});
