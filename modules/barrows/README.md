# barrows

Barrowtakers' barrows: Wake, stages, rising dead, guardians, Wrath,
death drops, run summaries and the charter check (`docs/design.md`,
R31-R41). It grows issue by issue; what it has now:

- The `grave` entity type: a spot wights rise from (no props).
- The `barrow` map property: `tier`, `king`, `guardian`, `guardianSpot`,
  `throneSpot`, `wight` and `earthfall` (a list of `{ x, y, floor }`).

```ts
import { barrows } from '#barrows';

modules: [[barrows, {}]]
```
