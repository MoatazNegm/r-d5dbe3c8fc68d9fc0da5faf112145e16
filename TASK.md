# Task: a card whose build lines are already made moves on when its last parts come in

Read `contracts/around.md`, `finished.js`, then `automaticStep` in `flow.js`. Node 18+, no packages, no network.

**Reported fault (reproduce it first).** A card has a `build` line and a `trade` line. The build line is made and finished; only then
the check of the card is ended (`a_end_check`) and the part of the trade line is bought. The card is back in `ST_SOURCE`. The part
comes in (`a_arrive`), nothing is missing any more, but the card stays in `ST_SOURCE`: `automaticStep` looks only at the build lines,
and their parts are used up, so none is "ready". `a_start`, `a_finish` and `a_hub_all` all answer 400 there.

## Step 1: reproduce, twice
Write `test/finished.test.js` (same style as `test/flow.test.js`) with the cases of the table below. Run `node test/run-all.js` twice on
the code as delivered and keep both outputs: the cases marked **F** must fail, all others pass. If none of the F cases fails, change no
code and report **NOT-REPRODUCED** with both outputs.

## Step 2: write `stageWhenMade(card, lineQty)` in `finished.js`
It returns the next stage, or `null` when the card stays.

1. **A part is here** when at least one of these holds:
   - its `origin` is `P_STOCK` or `P_USED`;
   - `forShelf` is `true`;
   - its `phase` is `P_KEPT`, `P_ARRIVED`, `P_SHELVED`, `P_ON_SHELF`, `P_MADE` or `P_FOR_SHELF`;
   - its `qty` is above 0 and `arrivedQty` is at least `qty`.
   A part is **for the shelf** when its `origin` is neither `P_STOCK` nor `P_USED`, and `forShelf` is `true` or its `phase` is
   `P_FOR_SHELF` or `P_SHELVED`. By the list above it counts as here: the card does not wait for it.
2. **The card moves on only when all of this holds** (else `null`):
   - it has at least one `build` line;
   - every `build` line is **finished**: each of its parts is here or `P_DROPPED`, and
     either `madeQty` is at least `lineQty(line)`, or it has a part in `P_MADE` and every part is `P_MADE`, `P_DROPPED` or for the shelf
     (finished by `a_finish` without counting the units);
   - every `trade` line has **come in**: at least one part is here **and not for the shelf**, and every other part is here or `P_DROPPED`
     (a line with only shelf parts got no units of its own, so the card stays);
   - no `service` line has a part that is not here and is in one of the "not here yet" phases.
3. **Where it goes:**
   - `ST_MADE` when a `build` or `service` line has a `hubQty` below `lineQty(line)`. The `hubQty` of a trade line is not looked at;
   - else `ST_BILLED` when `billNo` is set (not missing, `null` or `''`);
   - else `ST_HUB`.
4. **Odd data never throws.** A card that is missing or not an object, and `lines` that is not a list: `null`. Entries of `lines` or
   `parts` that are not objects (`null`, text, numbers, lists) are skipped; `parts` that is not a list counts as no parts. A quantity may be a
   number as text (`'2'`); a missing or unreadable one counts as 0. This holds for the result of `lineQty` too.
5. The card is never changed.

- **Editable**: `finished.js`. The only new file is `test/finished.test.js`. Every other file stays byte for byte.
- `finished.js` imports only `./stages.js`; plain functions and lists, comments in simple English. Use the units only through `lineQty`.
  Read fields with a dot (`part.phase`, `line.parts`), not by destructuring (`({ phase }) => ...`). Write each origin, phase and type
  as a whole word in quotes (`'P_KEPT'`), not put together from pieces.

## Cases for `test/finished.test.js`, through `act` of `flow.js`
Start (`start()` in `test/helpers.js`): build line `b`, 2 units, one part from the stock, in `ST_QUEUE`; trade line `t`, 2 units, one part
`p2` in `P_NEW`. "make" = `a_start`, `a_make` 2 of `b`, `a_finish`. "buy" = `a_end_check`, `a_order`. "in" = `a_arrive` 2 of `p2`.

| | steps | result |
|---|---|---|
| F | make, buy, in | `ST_MADE`; then `a_hub_line` 2 of `b`: `ST_HUB` |
| F | the same, then `a_hub_all` | 200, `ST_HUB` |
| F | make, `a_hub_line` 2 of `b`, buy, in | `ST_HUB` |
| F | the same with `a_hub_all` and `a_bill` before buy | `ST_BILLED`, `billNo` as before |
| F | `a_start`, `a_finish` (nothing counted), buy, in | `ST_MADE` |
| | make, buy; and make, buy, then only 1 of `p2` comes in | `ST_SOURCE` |
| F | the second one, then the other 1 comes in | `ST_MADE` |
| | make, buy with a second trade line whose part is still missing, in | `ST_SOURCE` |
| F | `t` has a second part `p4`, `P_FOR_SHELF`: make, buy, in; then `a_arrive` 2 of `p4` | `ST_MADE`, `p4` still `P_FOR_SHELF`; then 200, `ST_MADE`, `p4` is `P_SHELVED` |
| | `p2` itself is `P_FOR_SHELF`: make, `a_end_check`, in | `ST_SOURCE` |
| | a build line that is not made, its part from the stock: buy, in | `ST_QUEUE`, as today |
| | only a trade line: buy, in | `ST_HUB`, as today |

## How success is measured
- `node test/run-all.js` ends with `RESULT: PASS`, run twice.
- Hidden checks: rules 1 to 5 over all origins, phases, quantities, line types and odd inputs; the ways through `flow.js`; every file other
  than `finished.js` unchanged.

## Report
In your pull request text: REPRODUCED or NOT-REPRODUCED, both outputs of step 1, both outputs after the change, the number of tests run.
