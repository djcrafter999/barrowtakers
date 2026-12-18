# Tools

- `make-placeholder-art.py` draws the game's own placeholder tiles
  (`art-source/bt-tiles.png`) until M6 brings real art. Rebuild and import:

  ```
  python3 tools/make-placeholder-art.py
  npx flagstone art tileset art-source/bt-tiles.png --name bt-tiles --blocking 13,14,23 --opaque 1,2,8,11,18
  ```

  Then put back the tags in `content/tilesets/bt-tiles.tileset.json`:
  3 `saltwell`; 4 `saltwell`, `saltwell_circle`; 15 `marsh` (moveCost 1.5).
