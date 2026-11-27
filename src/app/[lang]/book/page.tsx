import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { BookingForm } from "./BookingForm";
import { db } from "@/lib/db";
import { alternates, formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/book">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.bookTitle,
    description: d.meta.bookDesc,
    alternates: alternates(lang, "/book"),
    openGraph: { title: d.meta.bookTitle, description: d.meta.bookDesc, url: `/${lang}/book`, locale: lang },
  };
}

export default async function Book({ params, searchParams }: PageProps<"/[lang]/book">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const pkgParam = Array.isArray(sp.package) ? sp.package[0] : sp.package;
  const d = await getDictionary(lang);
  const [packages, vehicles, addOns] = await Promise.all([
    db.package.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.vehicleType.findMany({ orderBy: { sortOrder: "asc" } }),
    db.addOn.findMany({ where: { active: true }, orderBy: { priceCents: "asc" } }),
  ]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{d.book.title}</h1>
      <BookingForm
        lang={lang}
        dict={d.book}
        initialPackage={pkgParam}
        packages={packages.map((p) => ({ id: p.id, slug: p.slug, name: pick(p, "name", lang), extra: `${d.packages.from} ${formatPrice(p.basePriceCents, lang)}` }))}
        vehicles={vehicles.map((v) => ({ id: v.id, slug: v.slug, name: pick(v, "name", lang), extra: `${d.packages.multiplier} ${(v.multiplierBp / 10000).toFixed(2)}` }))}
        addOns={addOns.map((a) => ({ id: a.id, slug: a.slug, name: pick(a, "name", lang), extra: `+${formatPrice(a.priceCents, lang)}` }))}
      />
    </div>
  );
}
