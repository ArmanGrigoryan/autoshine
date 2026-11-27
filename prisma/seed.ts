import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });

const packages = [
  { slug: "express-wash", sortOrder: 1, basePriceCents: 4500, durationMin: 60, nameEn: "Express wash", nameNl: "Expresswas", nameFr: "Lavage express",
    descEn: "Hand wash, wheels, windows and interior vacuum.", descNl: "Handwas, velgen, ramen en interieur stofzuigen.", descFr: "Lavage à la main, jantes, vitres et aspiration intérieure." },
  { slug: "full-detail", sortOrder: 2, basePriceCents: 14000, durationMin: 240, nameEn: "Full detail", nameNl: "Volledige detailing", nameFr: "Detailing complet",
    descEn: "Deep interior clean, clay bar, polish and sealant (demo price).", descNl: "Diepe interieurreiniging, clay bar, polijsten en sealant (demoprijs).", descFr: "Nettoyage intérieur en profondeur, clay bar, polissage et sealant (prix de démo)." },
  { slug: "protection-plus", sortOrder: 3, basePriceCents: 29000, durationMin: 420, nameEn: "Protection plus", nameNl: "Protection plus", nameFr: "Protection plus",
    descEn: "Full detail plus a long-lasting ceramic-style coating (demo price).", descNl: "Volledige detailing plus een duurzame coating in keramische stijl (demoprijs).", descFr: "Detailing complet et revêtement longue durée de type céramique (prix de démo)." },
];
const addOns = [
  { slug: "engine-bay", priceCents: 3500, extraMin: 30, nameEn: "Engine bay clean", nameNl: "Motorruimte reinigen", nameFr: "Nettoyage du compartiment moteur" },
  { slug: "headlight-restoration", priceCents: 4500, extraMin: 45, nameEn: "Headlight restoration", nameNl: "Koplampen opknappen", nameFr: "Rénovation des phares" },
  { slug: "pet-hair", priceCents: 2500, extraMin: 30, nameEn: "Pet hair removal", nameNl: "Dierenharen verwijderen", nameFr: "Retrait des poils d'animaux" },
  { slug: "leather-care", priceCents: 3000, extraMin: 30, nameEn: "Leather care", nameNl: "Lederverzorging", nameFr: "Soin du cuir" },
];
const vehicles = [
  { slug: "small", sortOrder: 1, multiplierBp: 10000, nameEn: "Small car", nameNl: "Kleine wagen", nameFr: "Petite voiture" },
  { slug: "sedan", sortOrder: 2, multiplierBp: 11500, nameEn: "Sedan / estate", nameNl: "Sedan / break", nameFr: "Berline / break" },
  { slug: "suv", sortOrder: 3, multiplierBp: 13500, nameEn: "SUV", nameNl: "SUV", nameFr: "SUV" },
  { slug: "van", sortOrder: 4, multiplierBp: 16000, nameEn: "Van / large SUV", nameNl: "Bestelwagen / grote SUV", nameFr: "Camionnette / grand SUV" },
];

async function main() {
  await db.activityLog.deleteMany();
  await db.bookingAddOn.deleteMany();
  await db.booking.deleteMany();
  await db.customer.deleteMany();
  await db.package.deleteMany();
  await db.addOn.deleteMany();
  await db.vehicleType.deleteMany();
  await db.setting.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@autoshine.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  await db.user.create({ data: { email: "staff@autoshine.demo", name: "Demo Technician", passwordHash: hash, role: "STAFF" } });
  await db.setting.create({ data: { id: 1, dailyCapacity: 3, closedWeekdays: "0" } });

  const pk: Awaited<ReturnType<typeof db.package.create>>[] = [];
  const ad: Awaited<ReturnType<typeof db.addOn.create>>[] = [];
  const vt: Awaited<ReturnType<typeof db.vehicleType.create>>[] = [];
  for (const p of packages) pk.push(await db.package.create({ data: p }));
  for (const a of addOns) ad.push(await db.addOn.create({ data: a }));
  for (const v of vehicles) vt.push(await db.vehicleType.create({ data: v }));

  const names = ["Thomas Wouters", "Marie Lefèvre", "Youssef Benali", "Eline Claes", "Pieter Maes", "Sofia Romano", "Lucas Hendrickx"];
  const customers: Awaited<ReturnType<typeof db.customer.create>>[] = [];
  for (const [i, n] of names.entries()) customers.push(await db.customer.create({ data: { name: n, email: `demo.driver${i + 1}@example.com` } }));

  // Demo history: completed/cancelled jobs in the last 3 weeks plus a few active jobs today and tomorrow.
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  let n = 0;
  const create = async (dayOffset: number, status: "COMPLETED" | "CANCELLED" | "BOOKED" | "CHECKED_IN" | "IN_PROGRESS" | "QUALITY_CHECK") => {
    const date = new Date(today.getTime() + dayOffset * 86_400_000);
    const pkg = pk[n % pk.length], veh = vt[(n * 3) % vt.length];
    const chosen = n % 2 === 0 ? [ad[n % ad.length]] : [];
    const price = Math.round((pkg.basePriceCents * veh.multiplierBp) / 10000) + chosen.reduce((s, a) => s + a.priceCents, 0);
    await db.booking.create({ data: {
      token: randomBytes(18).toString("base64url"), packageId: pkg.id, vehicleTypeId: veh.id, customerId: customers[n % customers.length].id,
      vehicleLabel: ["Black SUV", "Grey estate", "White hatchback", "Blue sedan"][n % 4], date, priceCents: price, durationMin: pkg.durationMin, status,
      addOns: { create: chosen.map((a) => ({ addOnId: a.id, priceCents: a.priceCents })) },
    } });
    n++;
  };
  for (let back = 1; back <= 21; back++) {
    const d = new Date(today.getTime() - back * 86_400_000).getUTCDay();
    if (d === 0) continue;
    await create(-back, back % 6 === 0 ? "CANCELLED" : "COMPLETED");
    if (back % 2 === 0) await create(-back, "COMPLETED");
  }
  await create(0, "IN_PROGRESS");
  await create(0, "CHECKED_IN");
  await create(0, "QUALITY_CHECK");
  console.log(`Seeded: ${pk.length} packages, ${ad.length} add-ons, ${vt.length} vehicle types, ${n} jobs. Logins: owner@autoshine.demo / staff@autoshine.demo, password demo1234`);
}

main().finally(() => db.$disconnect());
