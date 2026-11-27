import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/gallery">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.galleryTitle,
    description: d.meta.galleryDesc,
    alternates: alternates(lang, "/gallery"),
    openGraph: { title: d.meta.galleryTitle, description: d.meta.galleryDesc, url: `/${lang}/gallery`, locale: lang },
  };
}

// Illustrations are drawn inline (no stock photos, no real customer cars). Dimensions are fixed to avoid layout shift.
function Panel({ kind, after }: { kind: 0 | 1 | 2; after: boolean }) {
  const bg = after ? "#16283f" : "#3a3f45";
  const body = after ? "#5fd0f0" : "#8b949c";
  return (
    <svg viewBox="0 0 240 150" width="240" height="150" role="img" className="h-auto w-full rounded" aria-hidden="true">
      <rect width="240" height="150" fill={bg} />
      {kind === 0 && (
        <>
          <path d="M24 112l16-36c4-8 9-11 18-11h84c9 0 15 3 20 11l24 36v18H24z" fill={body} />
          {after && <path d="M70 70h70" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".7" />}
          {!after && <path d="M50 96l30-4M110 84l24 6M150 100l20-3" stroke="#5e656c" strokeWidth="3" />}
        </>
      )}
      {kind === 1 && (
        <>
          <rect x="50" y="40" width="140" height="70" rx="12" fill={body} />
          <rect x="62" y="52" width="116" height="46" rx="8" fill={after ? "#eef3f6" : "#6b7279"} />
          {!after && <circle cx="96" cy="76" r="9" fill="#4a4f55" />}
          {!after && <circle cx="140" cy="66" r="6" fill="#4a4f55" />}
        </>
      )}
      {kind === 2 && (
        <>
          <circle cx="90" cy="76" r="34" fill={after ? "#eef3f6" : "#7b838a"} />
          <circle cx="160" cy="76" r="34" fill={after ? "#eef3f6" : "#7b838a"} />
          {after && <path d="M70 62l12-8M140 62l12-8" stroke="#5fd0f0" strokeWidth="4" strokeLinecap="round" />}
        </>
      )}
    </svg>
  );
}

export default async function Gallery({ params }: PageProps<"/[lang]/gallery">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const items = [d.gallery.item1, d.gallery.item2, d.gallery.item3];
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-4xl font-bold">{d.gallery.title}</h1>
      <p className="mt-2 text-muted">{d.gallery.lead}</p>
      <ul className="mt-8 grid gap-6">
        {items.map((label, i) => (
          <li key={label} className="card">
            <h2 className="mb-3 text-lg font-bold">{label}</h2>
            <div className="grid grid-cols-2 gap-3">
              <figure>
                <Panel kind={i as 0 | 1 | 2} after={false} />
                <figcaption className="mt-1 text-sm font-semibold">{d.gallery.before}</figcaption>
              </figure>
              <figure>
                <Panel kind={i as 0 | 1 | 2} after />
                <figcaption className="mt-1 text-sm font-semibold">{d.gallery.after}</figcaption>
              </figure>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
