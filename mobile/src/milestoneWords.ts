import { duration } from "./format";
import type { Milestone, MilestoneKind } from "./types";

// Words for the personal bests. The Pi decides what is a best; this file only says it.
// Wording reports time home alone, resting and settling, never how the dog feels.

export const MILESTONE_KINDS: MilestoneKind[] = ["homeAlone", "longestRest", "fastestSettle"];

export const BEST_TITLE: Record<MilestoneKind, string> = {
  homeAlone: "Longest time home alone",
  longestRest: "Longest resting stretch",
  fastestSettle: "Fastest to settle",
};

const ACHIEVED: Record<MilestoneKind, (time: string) => string> = {
  homeAlone: (time) => `Home alone for ${time}`,
  longestRest: (time) => `Rested for ${time} in a row`,
  fastestSettle: (time) => `Settled after ${time}`,
};

/** "Rested for 41 minutes in a row, up from 22 minutes", or without the second part for the first record. */
export function milestoneLine(m: Milestone): string {
  const said = ACHIEVED[m.kind](duration(m.seconds * 1000));
  if (m.previousSeconds === null) return said;
  const way = m.kind === "fastestSettle" ? "down" : "up";
  return `${said}, ${way} from ${duration(m.previousSeconds * 1000)}`;
}

export const milestoneTitle = (m: Milestone): string =>
  m.previousSeconds === null ? "First record" : "New personal best";
