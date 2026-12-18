# Credits

Every piece of art, sound and music in `content/`, where it came from and
its license. Add a line whenever you import something.

| What | Files in `content/` | Source | License |
|------|---------------------|--------|---------|
| Placeholder tiles and item sprites | `tilesets/placeholder-tileset.png`, `sprites/placeholder-items.png` | Flagstone template | MIT |
| Town, Downs and barrow tiles (recoloured, with in-project drawing on top: salt circle, grave slabs, coffin, market cross, counter, kennel bars, hearth, straw, tussocks) | `tilesets/bt-tiles*.png` | LPC base assets by Lanea Zimmerman (Sharm), Stephen Challener (Redshrike), Charles Sanchez (CharlesGabriel), Manuel Riecke (MrBeast), Daniel Armstrong (HughSpectrum), Johannes Sjölund and others ([list](https://github.com/stefanbeller/lpc/blob/master/AUTHORS)), from [opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles](https://opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles) via [github.com/stefanbeller/lpc](https://github.com/stefanbeller/lpc): grass, dirt, brackish water, water, castle floors, house roof, dungeon wall, rock | CC-BY-SA 3.0 (dual GPL 3.0). **Share-alike:** these sheets are changed (recoloured, drawn over) and stay CC-BY-SA 3.0. Built by `tools/build-tiles.py`. |
| Barrow floors, walls, stairs, arch, gate (same sheets) | `tilesets/bt-tiles*.png` | [Dungeon Crawl Stone Soup 32x32 tiles](https://opengameart.org/content/dungeon-crawl-32x32-tiles), release Oct-5-2010 of [github.com/crawl/tiles](https://github.com/crawl/tiles) | CC0 |
| Takers, townsfolk, Wenna, wights, guardians, kings and the Claimant (layered, recoloured, shades made see-through) | `sprites/character.png`, `sprites/bt-taker_*.png`, `sprites/bt-{amis,cray,gessop,hessel,pell,quennell,reeve,tallow,townsfolk,wenna,steward_shade,twin_shade,wight,brine_wight,drowner,hound_wight,husk,mirror_wight,courtier,guardian,hearth_guardian,kennel_guardian,reed_guardian,twin_guardian,king,aelfrun,cyneward,eadric,osred,oswy,saelred,claimant}.png` | [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator): every layer file used, with its authors, licenses and source pages, is listed in [`docs/credits/lpc-characters.csv`](docs/credits/lpc-characters.csv) (written by `tools/build-sprites.py` from the generator's `CREDITS.csv`) | Per layer: CC-BY-SA 3.0, OGA-BY 3.0, CC-BY 3.0/4.0, CC0, GPL 2.0/3.0 (see the CSV). **Share-alike:** the changed CC-BY-SA layers stay CC-BY-SA 3.0. |
| Adder (4-way frames) | `sprites/bt-adder.png` | LPC base assets (snake), see the tiles row | CC-BY-SA 3.0 / GPL 3.0 |
| Rat, crab, hounds, marsh-hound, moth, Lid crawler (recoloured, mirrored for the second facing) | `sprites/bt-{rat,crab,hound,marsh_hound,moth,lid_crawler}.png` | Dungeon Crawl 32x32 tiles (grey rat, giant scorpion, hound, jackal, ghost moth, giant centipede) | CC0 |
| Cist, seal-stone, the Lid, the Takers' Stone | `sprites/bt-{cist,seal_stone,lid,takers_stone}.png` | Drawn by `tools/build-sprites.py` over Dungeon Crawl stone texture | CC0 texture; drawing same as the game |
| Barrowtakers placeholder icons (until #77 replaces them) | `sprites/bt-icons.png` | Drawn by `tools/make-placeholder-art.py` in this repository | Same as the game |

A pack you paid for usually lets you ship it in a game but not share its
files. If this repository holds such art, keep it private.
