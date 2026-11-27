import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { BookingError, cancelByToken, changeStatus, createBooking, dayAvailability, quote } from "@/lib/booking";

// Runs against the demo database (seeded). Uses far-future open weekdays so "today" never interferes.
function futureDay(offsetDays: number, weekday: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const dayA = futureDay(30, 3); // Wednesday
const dayB = futureDay(60, 4); // Thursday (for the concurrency test)
const sunday = futureDay(30, 0);
const emailDomain = "@autoshine-test.example";
let fullDetail = "", express = "", suv = "", small = "", engineBay = "", petHair = "";

const input = (n: number, date: string, over: Record<string, unknown> = {}) => ({
  packageId: fullDetail, vehicleTypeId: suv, addOnIds: [engineBay, petHair], date, name: `Test Driver ${n}`, email: `driver${n}${emailDomain}`, locale: "en" as const, ...over,
});
const cleanup = async () => {
  const ids = (await db.customer.findMany({ where: { email: { endsWith: emailDomain } }, select: { id: true } })).map((c) => c.id);
  await db.booking.deleteMany({ where: { customerId: { in: ids } } });
  await db.customer.deleteMany({ where: { id: { in: ids } } });
};

beforeAll(async () => {
  fullDetail = (await db.package.findUniqueOrThrow({ where: { slug: "full-detail" } })).id;
  express = (await db.package.findUniqueOrThrow({ where: { slug: "express-wash" } })).id;
  suv = (await db.vehicleType.findUniqueOrThrow({ where: { slug: "suv" } })).id;
  small = (await db.vehicleType.findUniqueOrThrow({ where: { slug: "small" } })).id;
  engineBay = (await db.addOn.findUniqueOrThrow({ where: { slug: "engine-bay" } })).id;
  petHair = (await db.addOn.findUniqueOrThrow({ where: { slug: "pet-hair" } })).id;
  await cleanup();
});
afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

describe("server-side price calculation", () => {
  it("SUV full detail + 2 add-ons = 14000 x 1.35 + 3500 + 2500", async () => {
    const q = await quote(fullDetail, suv, [engineBay, petHair]);
    expect(q.priceCents).toBe(18900 + 6000);
  });
  it("ignores any client-supplied price and stores the server price", async () => {
    const b = await createBooking({ ...input(1, dayA), priceCents: 1 });
    expect(b.priceCents).toBe(24900);
    expect(b.durationMin).toBe(Math.round((240 * 1.35) / 5) * 5 + 60);
  });
  it("rejects unknown packages and add-ons", async () => {
    await expect(createBooking(input(2, dayA, { packageId: "nope" }))).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(createBooking(input(2, dayA, { addOnIds: ["nope"] }))).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("daily capacity and opening days", () => {
  it("fills the day (capacity 3) and rejects the next booking", async () => {
    await createBooking(input(3, dayA, { packageId: express, vehicleTypeId: small, addOnIds: [] }));
    await createBooking(input(4, dayA, { packageId: express, vehicleTypeId: small, addOnIds: [] }));
    expect((await dayAvailability(dayA)).remaining).toBe(0);
    await expect(createBooking(input(5, dayA))).rejects.toMatchObject({ code: "FULL" });
  });
  it("frees a spot when a booking is cancelled", async () => {
    const b = await db.booking.findFirstOrThrow({ where: { customer: { email: `driver1${emailDomain}` } } });
    await cancelByToken(b.token);
    expect((await dayAvailability(dayA)).remaining).toBe(1);
    await createBooking(input(6, dayA));
  });
  it("rejects closed days and past dates", async () => {
    await expect(createBooking(input(7, sunday))).rejects.toMatchObject({ code: "CLOSED" });
    await expect(createBooking(input(7, "2020-01-01"))).rejects.toMatchObject({ code: "PAST" });
  });
  it("never exceeds capacity under simultaneous requests", async () => {
    const results = await Promise.allSettled([1, 2, 3, 4, 5].map((i) => createBooking(input(20 + i, dayB))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    const failures = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(failures.every((f) => f.reason instanceof BookingError && f.reason.code === "FULL")).toBe(true);
    expect(await db.booking.count({ where: { date: new Date(`${dayB}T00:00:00.000Z`), status: { not: "CANCELLED" } } })).toBe(3);
  });
});

describe("job workflow", () => {
  it("advances booked -> checked-in -> in-progress -> quality-check -> completed and rejects skipping", async () => {
    const b = await db.booking.findFirstOrThrow({ where: { customer: { email: `driver3${emailDomain}` } } });
    await expect(changeStatus(b.id, "IN_PROGRESS", "test")).rejects.toMatchObject({ code: "BAD_TRANSITION" });
    for (const s of ["CHECKED_IN", "IN_PROGRESS", "QUALITY_CHECK", "COMPLETED"] as const) {
      expect((await changeStatus(b.id, s, "test")).status).toBe(s);
    }
    await expect(changeStatus(b.id, "CANCELLED", "test")).rejects.toMatchObject({ code: "BAD_TRANSITION" });
    expect(await db.activityLog.count({ where: { entityId: b.id, action: "job.completed" } })).toBe(1);
  });
});
