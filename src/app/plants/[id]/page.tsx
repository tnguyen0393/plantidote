import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AffiliateLink from "@/components/AffiliateLink";
import Disclosure from "@/components/Disclosure";
import PhotoCredit from "@/components/PhotoCredit";
import SafetyChip from "@/components/SafetyChip";
import imageMeta from "@/data/image-meta.json";
import plants from "@/data/plants.json";
import { SOURCE_LABELS, careLabel, humidityLabel, lightLabel, sizeLabel, waterLabel } from "@/lib/format";
import { safetyLabel } from "@/lib/safety-label";
import { SITE_URL } from "@/lib/site";

type Params = { id: string };
type Plant = (typeof plants)[number];

const byId = new Map(plants.map((plant) => [plant.id, plant]));

export function generateStaticParams(): Params[] {
  return plants.map((plant) => ({ id: plant.id }));
}

function sentence(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  return /[.!?]$/.test(trimmed) ? ` ${trimmed}` : ` ${trimmed}.`;
}

function plantDescription(plant: Plant): string {
  return `${plant.common_name} (${plant.scientific_name}). Care level: ${careLabel(plant.care_level)}. Light: ${plant.light.map(lightLabel).join(", ")}. Water need: ${waterLabel(plant.water_need)}.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const plant = byId.get(id);
  if (!plant) return {};
  const description = plantDescription(plant);
  const url = `${SITE_URL}/plants/${id}/`;
  return {
    title: plant.common_name,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: plant.common_name,
      description,
      url,
    },
  };
}

export default async function PlantPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const plant = byId.get(id);
  if (!plant) notFound();
  const image = plant.images[0];
  const meta = imageMeta[id as keyof typeof imageMeta];
  const size = plant.mature_size;
  const url = `${SITE_URL}/plants/${id}/`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Thing",
    name: plant.common_name,
    alternateName: plant.scientific_name,
    description: plantDescription(plant),
    url,
  };
  const sources = Object.entries(plant.sources).flatMap(([field, value]) => {
    if (!value || typeof value !== "object" || !("source_url" in value)) return [];
    const row = value as { source_url: string; last_verified_date?: string };
    return [{ field, url: row.source_url, date: row.last_verified_date }];
  });

  return (
    <main className="wrap" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <figure className="photo">
        <img
          src={`/${image.path}`}
          alt={image.alt}
          width={meta.width}
          height={meta.height}
          loading="lazy"
          decoding="async"
        />
        <figcaption>
          <PhotoCredit plantId={id} image={image} />
        </figcaption>
      </figure>
      <h1>{plant.common_name}</h1>
      <p className="scientific">{plant.scientific_name}</p>
      <dl className="facts">
        <dt>Care level</dt>
        <dd>{careLabel(plant.care_level)}</dd>
        <dt>Light</dt>
        <dd>{plant.light.map(lightLabel).join(", ")}</dd>
        <dt>Water</dt>
        <dd>
          {waterLabel(plant.water_need)}
          {plant.water_cadence?.description ? `. ${plant.water_cadence.description}` : ""}
        </dd>
        <dt>Humidity</dt>
        <dd>{humidityLabel(plant.humidity)}</dd>
        <dt>Size</dt>
        <dd>
          {sizeLabel(plant.space_class)}
          {size?.height_in_min && size?.height_in_max
            ? ` · ${size.height_in_min}–${size.height_in_max} in tall`
            : ""}
        </dd>
        <dt>Pet safety</dt>
        <dd>
          <ul className="chips" aria-label={`${plant.common_name} pet safety`}>
            <SafetyChip label={safetyLabel("pets", plant.pet_safety)} />
          </ul>
          {sentence(plant.pet_safety?.toxic_principles)}
          {sentence(plant.pet_safety?.clinical_signs)}
        </dd>
        <dt>Human safety</dt>
        <dd>
          <ul className="chips" aria-label={`${plant.common_name} kid safety`}>
            <SafetyChip label={safetyLabel("kids", plant.human_safety)} />
          </ul>
          {plant.human_safety?.notes ? ` ${plant.human_safety.notes}` : ""}
        </dd>
      </dl>
      <h2>Sources</h2>
      <ul>
        {sources.map((source) => (
          <li key={`${source.field}-${source.url}`}>
            <a href={source.url}>{SOURCE_LABELS[source.field] ?? source.field}</a>
            {source.date ? ` — verified ${source.date}` : ""}
          </li>
        ))}
      </ul>
      <Disclosure />
      <AffiliateLink />
    </main>
  );
}
