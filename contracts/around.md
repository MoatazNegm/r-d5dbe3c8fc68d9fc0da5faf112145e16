# What surrounds `finished.js`

`flow.js` calls `stageWhenMade(card, lineQty)` after every action, only for a card in `ST_SOURCE` that the older rule left there.

- A returned stage: `flow.js` sets it and writes the trail entry. For `ST_MADE` it then marks the bought and taken parts `P_MADE`;
  parts for the shelf keep their phase, so they can still come in later.
- `null`: the card stays in `ST_SOURCE`.

`lineQty(line)` is given: the units of a line, a number (old data: a number as text). `0` is possible.

| field | meaning | sample |
|---|---|---|
| `card.lines` | the lines | `[{ id: 'b', type: 'build', ... }]` |
| `card.billNo` | the bill, when one is written; else missing, `null` or `''` | `'B-1'` |
| `line.type` | `'build'` (made here from its parts), `'service'`, or `'trade'` (bought and passed on). Any other or missing type counts as `'trade'` | `'build'` |
| `line.madeQty`, `line.hubQty` | units made; units in the hub. May be missing | `2` |
| `line.parts` | the parts of the line; may be missing | see below |
| `part.origin` | `'P_BUY'` to be bought, `'P_STOCK'` from the own stock, `'P_USED'` from the own stock and used up | `'P_BUY'` |
| `part.phase` | see below; compare with `canonStage` (old data: `'p made'`) | `'P_ORDERED'` |
| `part.qty`, `part.arrivedQty` | units needed; units that came from the supplier. May be missing | `2` |
| `part.forShelf` | `true`: the part is bought for the shelf: the card does not wait for it, and its units never belong to the line | `true` |

Phases:

- not here yet: `P_NEW`, `P_ASKED`, `P_SENT`, `P_CHOSEN`, `P_ORDERED`, `P_WAIT_START`
- here: `P_KEPT`, `P_ARRIVED`, `P_ON_SHELF`, `P_MADE` (used by a finished build line, or passed on)
- for the shelf: `P_FOR_SHELF` (on order, as `forShelf`), `P_SHELVED` (came in)
- `P_DROPPED`: cancelled, nothing will come
- `P_CONTRACT`: a running service

```js
// a finished build line, and a trade line whose parts have just come in: goes to ST_MADE
{ stage: 'ST_SOURCE', lines: [
  { id: 'b', type: 'build', qty: 2, madeQty: 2, parts: [{ id: 'p1', origin: 'P_USED', phase: 'P_MADE', qty: 2 }] },
  { id: 't', type: 'trade', qty: 2, hubQty: 2, parts: [{ id: 'p2', origin: 'P_BUY', phase: 'P_KEPT', qty: 2, arrivedQty: 2 }] }] }
```
