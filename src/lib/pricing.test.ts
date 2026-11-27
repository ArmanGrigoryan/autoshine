import { describe, expect, it } from "vitest";
import { canTransition, estimate, estimateMinutes, isOpenDay, nextStatus, vehiclePrice } from "./pricing";

describe("pricing", () => {
  it("applies the vehicle multiplier in basis points", () => {
    expect(vehiclePrice(10000, 10000)).toBe(10000);
    expect(vehiclePrice(10000, 13500)).toBe(13500);
    expect(vehiclePrice(9999, 12500)).toBe(12499); // rounds to whole cents
  });
  it("adds flat add-ons after the multiplier", () => {
    expect(estimate({ basePriceCents: 12000, multiplierBp: 13500, addOnPricesCents: [2500, 4000] })).toBe(16200 + 6500);
  });
  it("scales duration by vehicle size, rounded to 5 minutes, plus add-on time", () => {
    // 120 min x 1.35 = 162 -> 160 (nearest 5), plus 30 min add-on = 190
    expect(estimateMinutes(120, 13500, [30])).toBe(190);
  });
});

describe("workflow", () => {
  it("follows booked -> checked-in -> in-progress -> quality-check -> completed", () => {
    expect(nextStatus("BOOKED")).toBe("CHECKED_IN");
    expect(nextStatus("CHECKED_IN")).toBe("IN_PROGRESS");
    expect(nextStatus("IN_PROGRESS")).toBe("QUALITY_CHECK");
    expect(nextStatus("QUALITY_CHECK")).toBe("COMPLETED");
    expect(nextStatus("COMPLETED")).toBeNull();
  });
  it("does not allow skipping steps or reopening", () => {
    expect(canTransition("BOOKED", "IN_PROGRESS")).toBe(false);
    expect(canTransition("COMPLETED", "BOOKED")).toBe(false);
    expect(canTransition("CANCELLED", "CHECKED_IN")).toBe(false);
  });
  it("allows cancelling only before work starts", () => {
    expect(canTransition("BOOKED", "CANCELLED")).toBe(true);
    expect(canTransition("CHECKED_IN", "CANCELLED")).toBe(true);
    expect(canTransition("IN_PROGRESS", "CANCELLED")).toBe(false);
  });
});

describe("opening days", () => {
  it("treats configured weekdays as closed", () => {
    expect(isOpenDay("2030-01-06", "0")).toBe(false); // Sunday
    expect(isOpenDay("2030-01-07", "0")).toBe(true); // Monday
  });
});
