# Barrowtakers

A Flagstone game (top-down, tile-based, multiplayer, in the browser).

## Read first

1. `docs/design.md`: what the game is. Keep it current.
2. `AUTHORING.md`: the folder, the content formats, scripts and tests.
   `npx flagstone docs` has the full reference.
3. The open issues of this repository that the task touches: they are
   the backlog.

## How to work

- Change the game in small steps. After each: `npx flagstone validate`,
  then `npx flagstone test`. Both must pass before you move on.
- Look at your maps (`npx flagstone map ascii <map>`) and, for art and UI,
  take a screenshot (`npx flagstone screenshot --out shot.png`) and look at it.
- Start new content from existing objects (`npx flagstone content new
  <type> <name> --from <id>`); add art with `npx flagstone art`.
- Write a scenario test in `tests/` for every rule a script implements.
- Use `--json` when you parse a command's output.
- When a rule, map or system changes, update `docs/design.md` in the same
  commit. Ideas and bugs for later become issues, not notes.
- Commits are small, one change each, with an imperative subject
  (`maps: add the mill`). Work on a branch and open a pull request;
  CI (`.github/workflows/ci.yml`) runs validate, test and build.
- Commit `package-lock.json`: CI installs from it with `npm ci`.

## Rules

- Content is JSON in `content/`; logic is TypeScript in `scripts/`.
- Scripts are deterministic: use `ctx.rng` and ticks, never `Math.random`
  or `Date`.
- IDs are `barrowtakers:<name>`.
- `data/` holds the database and generated files: never commit it.
- Art packs as bought go in `art-source/`, which git ignores. Only what
  `npx flagstone art` imports into `content/` is committed. List every
  art, sound and music source with its license in `CREDITS.md`. A
  repository holding paid art stays private.

## Public repository

- Everything here is public: files, pictures, commits, branches, pull
  requests, issues, comments and logs. Keep out keys and passwords,
  anything personal about the owner (write "the owner", not a name),
  links to claude.ai pages, and names, links or code of private
  repositories.
- Every pull request is checked, over each commit's changes and message,
  the branch name, the title and the description. A match fails `check`,
  the job that `main` requires:
  - `.github/privacy-check.mjs` (settings beside it) is the check every
    Flagstone repository runs: keys, claude.ai links and ids, email
    addresses, home folder paths, private kinds of files, private
    repositories, commit addresses, and the owner's private word list,
    kept in the `PRIVATE_WORDS` secret. It fails when the list is missing,
    except on a fork's pull request, which can't read it. It also reads
    every file on each push to `main`. Don't edit the script here: a fix
    goes to the director, and the new version is copied in.
  - `tools/private-info.ts` asks GitHub whether anyone's repositories that
    are linked to are public, in the workflow only, and keeps what newer
    versions of the shared check no longer find.
- Before every push: `node .github/privacy-check.mjs` and
  `node tools/private-info.ts`. Before posting a pull request, issue or
  comment, run both with `--text <file>`. GitHub checks a pull request
  only when its text is already public.
- A match is fixed, not skipped, in the commit that holds it. Logs say
  where a match is but never what it is, and neither should a file, a
  test or a comment. Loosening a check needs the owner's yes.
- They can't read pictures, sounds, issues, comments or the message typed
  at a squash merge, and can't tell what is personal. Read those yourself.

## The engine

- Do not edit `node_modules/`.
- Send engine problems to the flagstone-engine project as a message. Do
  not file them on its repository. Search the
  [open issues](https://github.com/djcrafter999/flagstone-engine/issues)
  first. Include the engine version (from `package-lock.json`), the
  command and its full output with the problem code, and a failing
  scenario test that shows the problem as the smallest repro.
- Write each known engine problem and any stand-in for it in
  `docs/engine-notes.md`, and label the issue here that tracks removing
  the stand-in `engine`.
- A module only this game needs lives here (`npx flagstone module new
  <id>`). One that any game could use is a missing engine feature: send
  it the same way.
- Upgrade the engine only in a round the director starts, to that round's
  exact version. Read the
  [CHANGELOG](https://github.com/djcrafter999/flagstone-engine/blob/main/CHANGELOG.md),
  run `npm install --save-exact @flagstone-engine/cli@<version>` and the
  same for each `@flagstone-engine/*` package in `package.json`, then
  validate and test.

## Team rules

- Every pull request that changes what players see or hear shows it in the description: screenshots taken after the work is done, or a capture where motion matters.
- A milestone's visual report is an HTML page: what was built, screenshots and captures, test results, and what is next.
