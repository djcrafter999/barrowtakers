# tips

First-run tips (`docs/design.md`, UI and controls): a small card beside
the bar or icon it explains, for takers who have not finished First Lift.

| Tip | Shows | Points at |
|-----|-------|-----------|
| `start` | entering the world with no calling | nothing (top centre); goes at the first talk |
| `wake` | entering a barrow | the Wake bar |
| `curse` | a cursed relic comes into the bag | the curse icon; names that relic's effect |
| `ward` | after `curse` | the Ward bar |

Each tip shows once per visit (from entering the world to leaving it),
one at a time, until "Got it" or `showMs`. **Nothing is saved:** the
server reads the quest state, so finishing First Lift ends the tips for
good and takers from before the tips existed never see them.

The server decides (`server.ts`, event `tips:show { tip, item? }`), the
client holds the words and draws them (`client.ts`). Keep Wake timings
and amounts out of the words.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `until` | `barrowtakers:q_first_lift` | The quest that ends the tips. |
| `showMs` | 30000 | How long a tip stays up. |

## Commands and API

- `tips:off <player>` (admin): no tips for this visit. Captures of other
  things use it to keep the picture clear.
- `ctx.use('tips')`: `config`, `novice(entity)`.
