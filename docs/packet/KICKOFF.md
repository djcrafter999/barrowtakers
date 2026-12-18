# Kickoff: start Barrowtakers from this packet

You are the Claude Code session that starts **Barrowtakers**. This packet
is the plan. Do these steps in order, then stop and report.

1. **Unpack the packet.** If it arrived as a zip or as the single
   `barrowtakers-packet.md` file, recreate its files (each one is marked
   `=== FILE: <name> ===` in the single file). Keep them aside until
   step 3.
2. **Scaffold the game** in the repository root:
   `npx @flagstone-engine/cli@latest new barrowtakers --name "Barrowtakers"`,
   then `npm install`, `npx flagstone validate` and `npx flagstone test`.
   Both must pass. The packet targets engine v1.1.1; if `latest` is
   newer, read the engine CHANGELOG entries since v1.1.1 and note
   anything that changes the plan in `docs/engine-notes.md`.
3. **Put the plan in the repository.**
   - `design.md` replaces `docs/design.md`.
   - `story.md`, `content.md`, `milestones.md`, `art-and-audio.md` and
     `engine-notes.md` go into `docs/`.
   - `README.md` and `KICKOFF.md` go into `docs/packet/`.
   - Set the title in `CLAUDE.md` and `README.md` to Barrowtakers, and
     content ids to `barrowtakers:<name>`.
4. **Open the backlog.** Create a GitHub milestone for each milestone in
   `milestones.md` (M1 to M7), and one issue for each entry in
   `backlog.md`, with its labels and milestone. If you cannot create
   issues, write them to `docs/backlog.md` and tell me so I can post
   them.
5. **Open a pull request** named "Start Barrowtakers from its packet"
   with steps 2-3. Do not start on milestone issues in it.
6. **Report:** the PR link, the number of issues opened, and anything in
   the packet that does not fit the current engine. Two things are worth
   checking early and saying in the report if you can tell from the
   engine docs: whether a game-local module may change a player's
   walking time per tile (the Leaden curse, `docs/engine-notes.md`,
   Engine gaps), and whether a module can refuse another module's
   intent (Grasping relics refusing a drop).

After that PR merges, work the backlog one issue at a time, in milestone
order, following `CLAUDE.md`.
