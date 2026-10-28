// Calibrated against V0.5.2 combat; only newly generated equipment uses these curves.
export const LOOT = {
  cycleLog: .22,
  cycleRoot: .025,
  percentageBonusCap: .12,
  flatCap: 6,
  bagCapacity: 120,
  stashCapacity: 40,
  undoMs: 30_000,
  localMaxBytes: 2_000_000,
  // Preserve the old 2,000,000 UTF-16 character parser allowance (up to 6 MB UTF-8).
  importMaxBytes: 6_000_000,
  // Leave space for a pending item and changing character numbers in oversized legacy saves.
  localReserveBytes: 12_000,
} as const;
export function lootGrowth(cycle: number) {
  if (!Number.isSafeInteger(cycle) || cycle < 1) throw Error('掉落輪迴無效');
  return {
    flat: Math.min(LOOT.flatCap, 1 + LOOT.cycleLog * Math.log2(cycle) + LOOT.cycleRoot * Math.sqrt(cycle - 1)),
    percent: 1 + LOOT.percentageBonusCap * (1 - 1 / Math.sqrt(cycle)),
  };
}
