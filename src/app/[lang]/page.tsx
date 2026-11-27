import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { alternates, siteUrl } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.homeTitle,
    description: d.meta.homeDesc,
    alternates: alternates(lang),
    openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc, url: `/${lang}`, locale: lang },
    twitter: { title: d.meta.homeTitle, description: d.meta.homeDesc },
  };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);

  // Structured data only states what the demo contains. No address, rating or phone is invented.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AutoWash",
    name: "AutoShine Demo Detailing",
    description: d.meta.homeDesc,
    url: `${siteUrl}/${lang}`,
    inLanguage: lang,
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "08:30", closes: "17:30" },
    ],
    hasOfferCatalog: { "@type": "OfferCatalog", name: d.packages.title, url: `${siteUrl}/${lang}/packages` },
  };

  const steps = [
    [d.home.step1, d.home.step1d],
    [d.home.step2, d.home.step2d],
    [d.home.step3, d.home.step3d],
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="bg-charcoal text-[#eef3f6]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#5fd0f0]">{d.home.eyebrow}</p>
            <h1 className="text-4xl font-bold leading-tight md:text-6xl">{d.home.title}</h1>
            <p className="mt-5 max-w-lg text-lg text-[#c4d3de]">{d.home.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${lang}/book`} className="btn !bg-[#5fd0f0] !border-[#5fd0f0] !text-[#0e1a2b]">
                {d.home.cta}
              </Link>
              <Link href={`/${lang}/packages`} className="btn btn-ghost !text-[#eef3f6] !border-[#eef3f6]">
                {d.home.seePackages}
              </Link>
            </div>
          </div>
          <div aria-hidden="true" className="mx-auto w-full max-w-md">
            <svg viewBox="0 0 400 260" className="h-auto w-full">
              <defs>
                <linearGradient id="shine" x1="0" x2="1">
                  <stop offset="0" stopColor="#5fd0f0" stopOpacity="0" />
                  <stop offset=".5" stopColor="#ffffff" stopOpacity=".55" />
                  <stop offset="1" stopColor="#5fd0f0" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect width="400" height="260" rx="10" fill="#16283f" />
              <path d="M40 170l28-62c6-13 14-18 30-18h140c16 0 25 5 33 18l40 62v34H40z" fill="#5fd0f0" />
              <path d="M96 100h92v52H70zM204 100h60c8 0 12 3 16 9l24 43H204z" fill="#0e1a2b" opacity=".55" />
              <rect x="90" y="86" width="200" height="14" fill="url(#shine)" transform="skewX(-25)" />
              <circle cx="104" cy="204" r="26" fill="#0e1a2b" stroke="#eef3f6" strokeWidth="6" />
              <circle cx="296" cy="204" r="26" fill="#0e1a2b" stroke="#eef3f6" strokeWidth="6" />
              <path d="M330 40l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" fill="#eef3f6" />
              <path d="M62 60l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#eef3f6" opacity=".7" />
            </svg>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14" aria-label="How it works">
        <ol className="grid gap-6 md:grid-cols-3">
          {steps.map(([t, text], i) => (
            <li key={t} className="card">
              <span className="grid size-10 place-items-center rounded-full bg-charcoal font-display text-xl text-white">{i + 1}</span>
              <h2 className="mt-3 text-xl font-bold">{t}</h2>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
        <div className="card">
          <h2 className="text-xl font-bold">{d.home.hoursTitle}</h2>
          <p className="mt-2">{d.home.hours}</p>
        </div>
        <div className="card">
          <h2 className="text-xl font-bold">{d.home.locationTitle}</h2>
          <p className="mt-2 text-muted">{d.home.location}</p>
        </div>
      </section>
    </>
  );
}
