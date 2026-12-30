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
- Every pull request is checked for this by
  `.github/workflows/private-info.yml`, which runs
  `tools/private-info.ts` over what it adds: each commit's changes,
  message, author and committer, the branch name, the title and the
  description. Lines that were already there don't count.
  - **private info** looks for claude.ai links and ids, keys,
    passwords, email addresses, commits not made with GitHub's no-reply
    address, and links to repositories that aren't public.
  - **private words** compares with the owner's private word list, the
    `PRIVATE_WORDS` secret. When the list is missing, the check shows as
    skipped with a warning: nothing was compared, so it has not passed.
- The logs are public, so the check says where a match is but never what
  it is. Never put a private word in a file, a test or a log to explain
  a failure.
- The check runs after the push, when the text is already public. So
  look first: `node tools/private-info.ts --words <list> --text <file>`,
  with the list kept outside the repository and the pull request's title
  and description in the file. Without a list, run
  `node tools/private-info.ts patterns --text <file>`.
- It can't read pictures, sounds, issues, comments or the message typed
  at a squash merge, and it can't tell what is personal. Read those
  yourself.
- Loosening or skipping the check waits for the owner's yes.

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
