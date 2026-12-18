# callings

Barrowtakers' callings: Spade, Bell and Sling (`docs/design.md`, R1-R3,
Callings).

- **R1:** the Reeve's dialogue runs the action `choose_calling` with
  `args: { calling: "spade" | "bell" | "sling" }`. The choice goes in the
  `calling` flag (1 Spade, 2 Bell, 3 Sling) and is never changed: a
  second choice is refused with "Your calling is written, taker. The
  Hall does not unwrite its ink." The condition `has_calling` (with
  `args.calling`, that calling) gates the Reeve's branches.
- **Kit:** the calling weapon (equipped), a waxed jerkin (equipped) and
  20 groats.
- **R3:** +2 might (Spade), nerve (Bell) or wit (Sling) as a stats
  modifier (source `callings`), put back every time the character enters
  the world. Sling players are armed with basic attack range 5, again on
  every map change (combat arms with the default range).
- **R2:** the calling's skills at levels 1, 3, 6 and 10, learned on the
  choice, on level-up and on entry; another calling's skills are
  forgotten if a character somehow has them.

```ts
import { callings } from '#callings';

modules: [[callings, {}]]
```

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `flag` | `calling` | The flag holding the choice. |
| `kit` | waxed jerkin, equipped | Items every calling gets besides its weapon. |
| `currency` | 20 | Groats in the kit. |
| `callings` | Spade, Bell, Sling | Per calling: `name`, flag `value`, `attribute` and `bonus`, `weapon`, `range`, `skills` (`[{ level, skill }]`). |

## Events

- `callings:chosen` `{ entity, calling }` (broadcast).

## API (`ctx.use('callings')`)

`config`, `calling(entity)`, `choose(entity, calling)`.

## Admin commands

- `callings:choose <player> <spade|bell|sling>` (admin): as the Reeve.

## Titles

`titles` (config) maps flags to titles: `title_layer_of_kings` gives
"Layer of Kings", `title_keeper` "Keeper of the Catalogue". Every 10
ticks, and on entry, each player's first earned title goes on the
`callings:title` component (synced to observers; an empty title is
none). The client colours a titled name tag `titleColor`. API:
`title(entity)`.
