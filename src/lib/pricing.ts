// Pure pricing + workflow rules. The server always recomputes the price; client-side numbers are only a preview.

export type Money = number; // integer cents

export function vehiclePrice(basePriceCents: Money, multiplierBp: number): Money {
  return Math.round((basePriceCents * multiplierBp) / 10_000);
}

/** Estimate = base package price x vehicle multiplier + flat add-on prices. */
export function estimate(input: { basePriceCents: Money; multiplierBp: number; addOnPricesCents: Money[] }): Money {
  return vehiclePrice(input.basePriceCents, input.multiplierBp) + input.addOnPricesCents.reduce((a, b) => a + b, 0);
}

export function estimateMinutes(baseMin: number, multiplierBp: number, addOnMins: number[]): number {
  // Larger vehicles take proportionally longer, rounded to 5 minutes.
  const scaled = Math.round((baseMin * multiplierBp) / 10_000 / 5) * 5;
  return scaled + addOnMins.reduce((a, b) => a + b, 0);
}

export const STATUS_FLOW = ["BOOKED", "CHECKED_IN", "IN_PROGRESS", "QUALITY_CHECK", "COMPLETED"] as const;
export type Status = (typeof STATUS_FLOW)[number] | "CANCELLED";

/** Next allowed status in the workflow, or null when finished/cancelled. */
export function nextStatus(s: Status): Status | null {
  if (s === "CANCELLED" || s === "COMPLETED") return null;
  return STATUS_FLOW[STATUS_FLOW.indexOf(s) + 1];
}

export function canTransition(from: Status, to: Status): boolean {
  if (to === "CANCELLED") return from === "BOOKED" || from === "CHECKED_IN";
  return nextStatus(from) === to;
}

export function isOpenDay(date: string, closedWeekdays: string): boolean {
  const wd = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return !closedWeekdays.split(",").filter(Boolean).map(Number).includes(wd);
}
