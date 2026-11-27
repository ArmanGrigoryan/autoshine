"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BookingError, changeStatus } from "@/lib/booking";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import type { Status } from "@/lib/pricing";

// Every mutation re-checks the session on the server. Hiding buttons in the UI is not authorization.

async function log(actor: string, action: string, entity: string, entityId?: string) {
  await db.activityLog.create({ data: { actor, action, entity, entityId } });
}

export async function moveJob(lang: string, bookingId: string, to: Status) {
  const user = await requireUser(lang); // OWNER and STAFF may run the workflow
  try {
    await changeStatus(bookingId, to, user.email);
  } catch (e) {
    if (!(e instanceof BookingError)) throw e; // BAD_TRANSITION / NOT_FOUND are ignored (stale page)
  }
  revalidatePath(`/${lang}/admin`, "layout");
}

const pkgSchema = z.object({
  id: z.string(),
  priceEur: z.coerce.number().min(0).max(10000),
  durationMin: z.coerce.number().int().min(15).max(1440),
  active: z.boolean(),
});

export async function savePackage(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const p = pkgSchema.safeParse({ id: formData.get("id"), priceEur: formData.get("priceEur"), durationMin: formData.get("durationMin"), active: formData.get("active") === "on" });
  if (!p.success) return;
  await db.package.update({ where: { id: p.data.id }, data: { basePriceCents: Math.round(p.data.priceEur * 100), durationMin: p.data.durationMin, active: p.data.active } });
  await log(user.email, "package.updated", "Package", p.data.id);
  revalidatePath(`/${lang}`, "layout");
}

const addOnSchema = z.object({ id: z.string(), priceEur: z.coerce.number().min(0).max(1000), extraMin: z.coerce.number().int().min(0).max(480), active: z.boolean() });

export async function saveAddOn(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const p = addOnSchema.safeParse({ id: formData.get("id"), priceEur: formData.get("priceEur"), extraMin: formData.get("extraMin"), active: formData.get("active") === "on" });
  if (!p.success) return;
  await db.addOn.update({ where: { id: p.data.id }, data: { priceCents: Math.round(p.data.priceEur * 100), extraMin: p.data.extraMin, active: p.data.active } });
  await log(user.email, "addon.updated", "AddOn", p.data.id);
  revalidatePath(`/${lang}`, "layout");
}

const vehicleSchema = z.object({ id: z.string(), multiplier: z.coerce.number().min(0.5).max(5) });

export async function saveVehicle(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const p = vehicleSchema.safeParse({ id: formData.get("id"), multiplier: formData.get("multiplier") });
  if (!p.success) return;
  await db.vehicleType.update({ where: { id: p.data.id }, data: { multiplierBp: Math.round(p.data.multiplier * 10000) } });
  await log(user.email, "vehicle.updated", "VehicleType", p.data.id);
  revalidatePath(`/${lang}`, "layout");
}

const settingSchema = z.object({ dailyCapacity: z.coerce.number().int().min(1).max(50) });

export async function saveSettings(lang: string, formData: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  const p = settingSchema.safeParse({ dailyCapacity: formData.get("dailyCapacity") });
  if (!p.success) return;
  const closed = [0, 1, 2, 3, 4, 5, 6].filter((d) => formData.get(`closed${d}`) === "on").join(",");
  await db.setting.upsert({ where: { id: 1 }, update: { dailyCapacity: p.data.dailyCapacity, closedWeekdays: closed }, create: { id: 1, dailyCapacity: p.data.dailyCapacity, closedWeekdays: closed } });
  await log(user.email, "settings.updated", "Setting", "1");
  revalidatePath(`/${lang}`, "layout");
}
