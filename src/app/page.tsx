import type { Metadata } from "next";
import Link from "next/link";
import plants from "@/data/plants.json";
import { SITE_HOOK, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: SITE_NAME },
  description: SITE_HOOK,
  alternates: { canonical: `${SITE_URL}/` },
};

const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  description: SITE_HOOK,
};

export default function HomePage() {
  const list = [...plants].sort((a, b) => a.common_name.localeCompare(b.common_name));
  return (
    <main className="wrap" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }} />
      <h1>{SITE_NAME}</h1>
      <p className="lede">{SITE_HOOK}</p>
      <p>
        <Link className="btn" href="/quiz/">
          Start
        </Link>
      </p>
      <h2>Plants</h2>
      <ul className="plant-index">
        {list.map((plant) => (
          <li key={plant.id}>
            <Link href={`/plants/${plant.id}/`}>{plant.common_name}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
