import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { canTransition, estimate, estimateMinutes, isOpenDay, type Status } from "@/lib/pricing";

export const bookingInput = z.object({
  packageId: z.string().min(1),
  vehicleTypeId: z.string().min(1),
  addOnIds: z.array(z.string()).max(20).default([]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().max(30).optional(),
  vehicleLabel: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(300).optional(),
  locale: z.enum(["en", "nl", "fr"]).default("en"),
});
export type BookingInput = z.infer<typeof bookingInput>;

export class BookingError extends Error {
  constructor(public code: "FULL" | "CLOSED" | "PAST" | "NOT_FOUND" | "INVALID" | "BAD_TRANSITION") {
    super(code);
  }
}

const dayDate = (date: string) => new Date(`${date}T00:00:00.000Z`);
const todayStr = () => new Date().toISOString().slice(0, 10);

/** How many jobs the shop can still take on a given day. */
export async function dayAvailability(date: string) {
  const setting = (await db.setting.findUnique({ where: { id: 1 } })) ?? { dailyCapacity: 4, closedWeekdays: "0" };
  const open = isOpenDay(date, setting.closedWeekdays) && date >= todayStr();
  const used = await db.booking.count({ where: { date: dayDate(date), status: { not: "CANCELLED" } } });
  return { open, capacity: setting.dailyCapacity, used, remaining: open ? Math.max(0, setting.dailyCapacity - used) : 0 };
}

/** Server-side price quote. Used by the booking and by the public estimate endpoint. */
export async function quote(packageId: string, vehicleTypeId: string, addOnIds: string[]) {
  const [pkg, vehicle, addOns] = await Promise.all([
    db.package.findUnique({ where: { id: packageId } }),
    db.vehicleType.findUnique({ where: { id: vehicleTypeId } }),
    db.addOn.findMany({ where: { id: { in: addOnIds }, active: true } }),
  ]);
  if (!pkg || !pkg.active || !vehicle || addOns.length !== new Set(addOnIds).size) throw new BookingError("NOT_FOUND");
  return {
    pkg,
    vehicle,
    addOns,
    priceCents: estimate({ basePriceCents: pkg.basePriceCents, multiplierBp: vehicle.multiplierBp, addOnPricesCents: addOns.map((a) => a.priceCents) }),
    durationMin: estimateMinutes(pkg.durationMin, vehicle.multiplierBp, addOns.map((a) => a.extraMin)),
  };
}

export async function createBooking(raw: unknown) {
  const parsed = bookingInput.safeParse(raw);
  if (!parsed.success) throw new BookingError("INVALID");
  const input = parsed.data;
  if (input.date < todayStr()) throw new BookingError("PAST");
  const q = await quote(input.packageId, input.vehicleTypeId, input.addOnIds);
  const token = randomBytes(18).toString("base64url");

  return db.$transaction(async (tx) => {
    // Serialize concurrent bookings for the same day so capacity can never be exceeded.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"autoshine:" + input.date}))`;
    const setting = (await tx.setting.findUnique({ where: { id: 1 } })) ?? { dailyCapacity: 4, closedWeekdays: "0" };
    if (!isOpenDay(input.date, setting.closedWeekdays)) throw new BookingError("CLOSED");
    const used = await tx.booking.count({ where: { date: dayDate(input.date), status: { not: "CANCELLED" } } });
    if (used >= setting.dailyCapacity) throw new BookingError("FULL");

    const customer = await tx.customer.upsert({
      where: { email: input.email.toLowerCase() },
      update: { name: input.name, phone: input.phone },
      create: { name: input.name, email: input.email.toLowerCase(), phone: input.phone },
    });
    const booking = await tx.booking.create({
      data: {
        token, packageId: q.pkg.id, vehicleTypeId: q.vehicle.id, customerId: customer.id,
        vehicleLabel: input.vehicleLabel || null, notes: input.notes || null, date: dayDate(input.date),
        priceCents: q.priceCents, durationMin: q.durationMin, locale: input.locale,
        addOns: { create: q.addOns.map((a) => ({ addOnId: a.id, priceCents: a.priceCents })) },
      },
    });
    await tx.activityLog.create({ data: { actor: "customer", action: "booking.created", entity: "Booking", entityId: booking.id, detail: `${q.pkg.slug} ${q.vehicle.slug} ${input.date}` } });
    return booking;
  });
}

export async function changeStatus(bookingId: string, to: Status, actor: string) {
  return db.$transaction(async (tx) => {
    const b = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!b) throw new BookingError("NOT_FOUND");
    if (!canTransition(b.status as Status, to)) throw new BookingError("BAD_TRANSITION");
    const updated = await tx.booking.update({ where: { id: bookingId }, data: { status: to } });
    await tx.activityLog.create({ data: { actor, action: `job.${to.toLowerCase()}`, entity: "Booking", entityId: bookingId, detail: `${b.status} -> ${to}` } });
    return updated;
  });
}

export async function cancelByToken(token: string) {
  const b = await db.booking.findUnique({ where: { token } });
  if (!b) throw new BookingError("NOT_FOUND");
  if (b.status === "CANCELLED") return b;
  return changeStatus(b.id, "CANCELLED", "customer");
}
