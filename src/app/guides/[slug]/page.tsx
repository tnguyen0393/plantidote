import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MarkdownBody from "@/components/MarkdownBody";
import { blocksForGuide, guideBySlug, loadGuides } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return loadGuides().map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) return {};
  const url = `${SITE_URL}/guides/${slug}/`;
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: url },
    openGraph: {
      title: guide.title,
      description: guide.description,
      url,
    },
  };
}

export default async function GuidePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();
  const url = `${SITE_URL}/guides/${slug}/`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: guide.title,
    description: guide.description,
    url,
  };
  return (
    <main className="wrap" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <article className="copy">
        <MarkdownBody blocks={blocksForGuide(slug)} />
      </article>
    </main>
  );
}
