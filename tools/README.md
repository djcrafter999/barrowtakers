# Tools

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
