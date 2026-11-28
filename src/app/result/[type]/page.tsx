import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ResultPicks from "@/components/ResultPicks";
import artTypes from "@/data/art-types.json";
import plants from "@/data/plants.json";
import types from "@/data/types.json";
import { characterAlt } from "@/lib/character-alt";
import { accentForSlug } from "@/lib/palette";
import { SITE_URL, characterSrc, isLiveType, slugForType, typeIdForSlug } from "@/lib/site";

type Params = { type: string };

const familyById: Record<string, string> = {};
for (const plant of plants) {
  if (plant.family) familyById[plant.id] = plant.family;
}

export function generateStaticParams(): Params[] {
  return types.filter((type) => isLiveType(type)).map((type) => ({ type: slugForType(type.id) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { type: slug } = await params;
  const id = typeIdForSlug(slug);
  const type = types.find((item) => item.id === id && isLiveType(item));
  if (!type) return {};
  const url = `${SITE_URL}/result/${slug}/`;
  const description = type.blurb;
  return {
    title: type.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: type.name,
      description,
      url,
      images: [
        {
          url: `/og/${slug}.png`,
          width: 1200,
          height: 630,
          alt: `${type.name}. ${type.blurb}`,
        },
      ],
    },
  };
}

export default async function ResultPage({ params }: { params: Promise<Params> }) {
  const { type: slug } = await params;
  const id = typeIdForSlug(slug);
  const type = types.find((item) => item.id === id && isLiveType(item));
  if (!type || !id) notFound();
  const accent = accentForSlug(slug);
  const url = `${SITE_URL}/result/${slug}/`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Thing",
    name: type.name,
    description: type.blurb,
    url,
    image: `${SITE_URL}${characterSrc(slug)}`,
  };
  return (
    <main className="wrap" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="hero-type">
        <img
          src={characterSrc(slug)}
          alt={characterAlt(
            id,
            Object.values(artTypes),
            types.find((item) => item.id === id)?.character.alt ?? "",
          )}
          width={1024}
          height={1024}
          style={{ background: accent.tint }}
        />
        <div className="panel" style={{ background: accent.tint }}>
          <h1>{type.name}</h1>
          <p>{type.blurb}</p>
        </div>
      </div>
      <ResultPicks typeId={id} slug={slug} familyById={familyById} />
    </main>
  );
}
