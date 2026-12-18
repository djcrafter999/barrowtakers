# curses

Barrowtakers' curses, Ward and the Claim (`docs/design.md`, R5-R30,
R42-R44). It grows milestone by milestone; what it does now:

- **R4:** death does not change Ward. Combat's respawn refills every
  resource, so the module keeps the Ward a character had when they died
  and sets it back when they respawn.

```ts
import { curses } from '#curses';

modules: [[curses, {}]]
```

## Config

None yet.
