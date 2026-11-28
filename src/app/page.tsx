import type { Metadata } from "next";
import Link from "next/link";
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
  return (
    <main className="wrap" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }} />
      <h1>{SITE_NAME}</h1>
      <p className="lede">{SITE_HOOK}</p>
      <p className="quiz-actions">
        <Link className="btn" href="/quiz/">
          Start
        </Link>
        <Link className="btn btn-ghost" href="/plants/">
          Browse all plants
        </Link>
      </p>
    </main>
  );
}
