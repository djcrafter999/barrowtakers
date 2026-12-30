# Tools

- `build-tiles.py` builds the real tilesets (M6, #75) from two packs in
  `art-source/` (git-ignored, see `CREDITS.md` for licenses):
  `art-source/lpc-base/` (the `sprites/` folder of
  https://github.com/stefanbeller/lpc, the LPC base assets) and
  `art-source/dcss/` (`releases/Ancient/Oct-5-2010` of
  https://github.com/crawl/tiles, the CC0 Dungeon Crawl 32x32 tiles).
  It keeps the 32 slots of the placeholder sheet below, so maps are not
  repainted, and writes one accent copy per barrow:

  ```
  python3 tools/build-tiles.py
  npx flagstone art tileset art-source/bt-tiles.png --name bt-tiles --force
  git checkout content/tilesets/bt-tiles.tileset.json   # keep the tags below
  for a in brine reed hound ash twin long; do
    npx flagstone art tileset art-source/bt-tiles-$a.png --name bt-tiles-$a --force
    sed "s/bt-tiles.png/bt-tiles-$a.png/" content/tilesets/bt-tiles.tileset.json > content/tilesets/bt-tiles-$a.tileset.json
  done
  ```

- `build-sprites.py` builds every character and object sheet (the small
  creatures are drawn by `art-scripts/creatures.mjs`)
  (M6, #76) into `art-source/sprites/`, with `credits.csv` (the
  generator's credits for exactly the layers used; copy it to
  `docs/credits/lpc-characters.csv`). It reads the LPC character
  generator's files from `art-source/lpc-gen/` (`spritesheets/` and
  `CREDITS.csv` of
  https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator;
  `--need <list of the repository's files>` prints which ones), plus
  `lpc-base/` and `dcss/`. `import-sprites.sh` imports them all, keeping
  the sprite IDs the NPCs use:

  ```
  python3 tools/build-sprites.py
  sh tools/import-sprites.sh
  cp art-source/sprites/credits.csv docs/credits/lpc-characters.csv
  ```

- `build-icons.py` renders every icon (M6, #77) from game-icons.net
  SVGs in `art-source/game-icons/` (a clone of
  https://github.com/game-icons/icons; needs `pip install cairosvg`),
  keeping every animation name of the old sheet, and writes
  `docs/credits/game-icons.csv`:

  ```
  python3 tools/build-icons.py
  npx flagstone art sprite art-source/bt-icons.png --name bt-icons --frame 32x32 --anims "$(cat art-source/bt-icons.anims.txt)" --force
  npx flagstone art sprite art-source/bt-items.png --name items --frame 32x32 --anims "$(cat art-source/bt-items.anims.txt)" --force
  ```

- `make-placeholder-art.py` draws the game's own placeholder tiles
  (`art-source/bt-tiles.png`) until M6 brings real art. Rebuild and import:

  ```
  python3 tools/make-placeholder-art.py
  npx flagstone art tileset art-source/bt-tiles.png --name bt-tiles --blocking 13,14,23,25,29,31 --opaque 1,2,8,11,18
  ```

  Then put back the tags in `content/tilesets/bt-tiles.tileset.json`:
  3 `saltwell`; 4 `saltwell`, `saltwell_circle`; 15 `marsh` (moveCost 1.5);
  24 `water` (moveCost 2); 27 `ash` (moveCost 1.25).

  The same script draws `art-source/bt-icons.png` (curse, relic and
  status icons; it prints the `--anims` list) and one sheet per figure
  (`art-source/bt-<name>.png`, idle + two walk frames):

  ```
  npx flagstone art sprite art-source/bt-icons.png --name bt-icons --frame 32x32 --anims "idle=13;<printed list>"
  npx flagstone art sprite art-source/bt-wight.png --name bt-wight --frame 32x32 --anims 'idle=0;walk=1-2@150'
  ```

- **make-sounds.py** and **make-music.py** (M6) write the `.ogg` files in
  `content/sounds/` straight away (Python with numpy, and ffmpeg with
  libvorbis). `make-sounds.py` cuts and layers Kenney's CC0 Impact Sounds
  and RPG Audio from `art-source/kenney/` with synthesis; `make-music.py`
  is synthesis only (the map music, the Laying choir and the five Wake
  ambiences, all loopable). Run either again to rebuild every file it
  makes; the `.json` next to each sound is edited by hand.

  ```
  python3 tools/make-sounds.py && python3 tools/make-music.py
  ```

- `private-info.ts` asks GitHub, in the workflow, whether the
  repositories a pull request links to are public, and keeps what newer
  versions of the shared privacy check no longer find (`CLAUDE.md`,
  Public repository).
