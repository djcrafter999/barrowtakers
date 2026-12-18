#!/bin/sh
# Imports the sheets tools/build-sprites.py wrote (art-source/sprites/) into
# content/sprites/, keeping the IDs the NPCs use (bt-<name>, and `character`
# for a taker with no calling yet). Run from the game folder.
set -e
while IFS="$(printf '\t')" read -r name frame anims; do
  id="bt-$name"
  [ "$name" = character ] && id=character
  anchor=""
  [ "$frame" = 64x64 ] && anchor="--anchor 0.5,0.95"
  npx flagstone art sprite "art-source/sprites/$name.png" --name "$id" --frame "$frame" $anchor --anims "$anims" --force >/dev/null
done < art-source/sprites/anims.txt
# Animations that play once.
node -e '
const fs = require("fs");
for (const f of fs.readdirSync("content/sprites").filter((f) => f.endsWith(".sprite.json"))) {
  const p = "content/sprites/" + f, s = JSON.parse(fs.readFileSync(p, "utf8"));
  let changed = false;
  for (const [k, a] of Object.entries(s.animations))
    if (/^(attack|death|rise|break|kneel)/.test(k) && a.loop !== false && k !== "kneel") { a.loop = false; changed = true; }
  if (changed) fs.writeFileSync(p, JSON.stringify(s, null, 2) + "\n");
}'
