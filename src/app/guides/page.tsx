import type { Metadata } from "next";
import Link from "next/link";
import { GUIDE_INDEX, loadGuides } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

const url = `${SITE_URL}/guides/`;

export const metadata: Metadata = {
  title: GUIDE_INDEX.title,
  description: GUIDE_INDEX.description,
  alternates: { canonical: url },
  openGraph: {
    title: GUIDE_INDEX.title,
    description: GUIDE_INDEX.description,
    url,
  },
};

export default function GuidesIndexPage() {
  const guides = loadGuides();
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: GUIDE_INDEX.title,
    description: GUIDE_INDEX.description,
    url,
  };
  return (
    <main className="wrap" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1>{GUIDE_INDEX.title}</h1>
      <ul className="guide-list">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <h2>
              <Link href={guide.url}>{guide.title}</Link>
            </h2>
            <p>{guide.description}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
