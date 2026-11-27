import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { db } from "@/lib/db";
import { alternates, formatPrice, pick, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/packages">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.packagesTitle,
    description: d.meta.packagesDesc,
    alternates: alternates(lang, "/packages"),
    openGraph: { title: d.meta.packagesTitle, description: d.meta.packagesDesc, url: `/${lang}/packages`, locale: lang },
  };
}

export default async function Packages({ params }: PageProps<"/[lang]/packages">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const [packages, addOns, vehicles] = await Promise.all([
    db.package.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.addOn.findMany({ where: { active: true }, orderBy: { priceCents: "asc" } }),
    db.vehicleType.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: packages.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Service",
        name: pick(p, "name", lang),
        description: pick(p, "desc", lang),
        offers: { "@type": "Offer", price: (p.basePriceCents / 100).toFixed(2), priceCurrency: "EUR", url: `${siteUrl}/${lang}/book?package=${p.slug}` },
      },
    })),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="text-4xl font-bold">{d.packages.title}</h1>
      <p className="mt-2 text-muted">{d.packages.estimateNote}</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {packages.map((p) => (
          <li key={p.id} className="card flex flex-col">
            <h2 className="text-xl font-bold">{pick(p, "name", lang)}</h2>
            <p className="mt-2 flex-1 text-muted">{pick(p, "desc", lang)}</p>
            <p className="mt-4 text-sm">{d.packages.from}</p>
            <p className="text-3xl font-bold">{formatPrice(p.basePriceCents, lang)}</p>
            <p className="text-sm text-muted">~{p.durationMin} {d.packages.minutes}</p>
            <Link href={`/${lang}/book?package=${p.slug}`} className="btn mt-4">
              {d.packages.book}
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 text-2xl font-bold">{d.packages.vehiclesTitle}</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {vehicles.map((v) => (
          <li key={v.id} className="card flex justify-between py-3">
            <span>{pick(v, "name", lang)}</span>
            <strong>{d.packages.multiplier} {(v.multiplierBp / 10000).toFixed(2)}</strong>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 text-2xl font-bold">{d.packages.addOnsTitle}</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {addOns.map((a) => (
          <li key={a.id} className="card flex justify-between py-3">
            <span>{pick(a, "name", lang)} <span className="text-sm text-muted">(+{a.extraMin} {d.packages.minutes})</span></span>
            <strong>+{formatPrice(a.priceCents, lang)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
