"use server";

import { BookingError, cancelByToken, createBooking, dayAvailability, quote } from "@/lib/booking";

/** Server-calculated estimate for the live preview. The booking recomputes it again. */
export async function getEstimate(packageId: string, vehicleTypeId: string, addOnIds: string[]) {
  try {
    const q = await quote(packageId, vehicleTypeId, addOnIds);
    return { ok: true as const, priceCents: q.priceCents, durationMin: q.durationMin };
  } catch {
    return { ok: false as const };
  }
}

export async function getDay(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { open: false, remaining: 0, capacity: 0, used: 0 };
  return dayAvailability(date);
}

export type SubmitResult = { ok: true; token: string } | { ok: false; error: "name" | "email" | "full" | "closed" | "past" | "generic" };

export async function submitBooking(input: {
  packageId: string; vehicleTypeId: string; addOnIds: string[]; date: string; name: string; email: string;
  phone?: string; vehicleLabel?: string; notes?: string; locale: "en" | "nl" | "fr";
}): Promise<SubmitResult> {
  try {
    const b = await createBooking(input);
    return { ok: true, token: b.token };
  } catch (e) {
    if (e instanceof BookingError) {
      if (e.code === "FULL") return { ok: false, error: "full" };
      if (e.code === "CLOSED") return { ok: false, error: "closed" };
      if (e.code === "PAST") return { ok: false, error: "past" };
      if (e.code === "INVALID") return { ok: false, error: !input.name || input.name.trim().length < 2 ? "name" : "email" };
    }
    console.error("submitBooking failed", e);
    return { ok: false, error: "generic" };
  }
}

export async function cancelBooking(token: string) {
  try {
    await cancelByToken(token);
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}
