// Where a card goes from ST_SOURCE when its build lines are already made. flow.js calls stageWhenMade; TASK.md states the rule.
// Pure function: no store, no clock; the card is not changed.
import { ST_MADE, ST_HUB, ST_BILLED, canonStage } from './stages.js';

// card = the card in ST_SOURCE; lineQty(line) = the units of a line.
// The next stage (ST_MADE, ST_HUB or ST_BILLED), or null: the card stays.
export const stageWhenMade = (card, lineQty) => null;
