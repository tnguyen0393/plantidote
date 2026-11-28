import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import PhotoCredit from "@/components/PhotoCredit";
import PlantFilters, { type PlantFilterFact } from "@/components/PlantFilters";
import imageMeta from "@/data/image-meta.json";
import plants from "@/data/plants.json";
import { careLabel } from "@/lib/format";
import { safetyVerdict, type SafetyVerdict } from "@/lib/safety-label";
import { SITE_URL } from "@/lib/site";

const PAGE_PATH = "/plants/";
const PAGE_TITLE = "All plants";
// TODO(content editor): functional label only, not edited catalog copy.
const PAGE_DESCRIPTION = "Catalog of every indoor plant, with a photo, care level, and safety labels.";

const CARE_ORDER = ["easy", "moderate", "challenging"];

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${PAGE_PATH}` },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}${PAGE_PATH}`,
  },
};

type Plant = (typeof plants)[number];

function sortedPlants(): Plant[] {
  return [...plants].sort((a, b) => a.common_name.localeCompare(b.common_name));
}

function careLevelsIn(list: Plant[]): string[] {
  const present = new Set<string>(list.map((plant) => plant.care_level).filter((level) => Boolean(level)));
  const known = CARE_ORDER.filter((level) => present.has(level));
  const extra = [...present].filter((level) => !CARE_ORDER.includes(level)).sort();
  return [...known, ...extra];
}

function SafetyChip({
  verdict,
  safeText,
  toxicText,
  unknownText,
}: {
  verdict: SafetyVerdict;
  safeText: string;
  toxicText: string;
  unknownText: string;
}): ReactNode {
  if (verdict === "safe") return <li className="chip">{safeText}</li>;
  if (verdict === "toxic") return <li className="chip chip-caution">{toxicText}</li>;
  return <li className="chip chip-unknown">{unknownText}</li>;
}

function PlantCard({ plant }: { plant: Plant }) {
  const image = plant.images[0];
  const meta = imageMeta[plant.id as keyof typeof imageMeta];
  if (!image || !meta) {
    throw new Error(`Missing hero image for ${plant.id}`);
  }
  const href = `/plants/${plant.id}/`;
  const pet = safetyVerdict([plant.pet_safety?.cats, plant.pet_safety?.dogs]);
  const kid = safetyVerdict(plant.human_safety?.humans);
  const lowLight = plant.light.includes("low");
  return (
    <li
      className="plant-card"
      data-pet={pet}
      data-kid={kid}
      data-low-light={lowLight ? "true" : "false"}
      data-care={plant.care_level ?? ""}
    >
      <article>
        <figure className="photo">
          <Link href={href}>
            <img
              src={`/${image.path}`}
              alt={image.alt}
              width={meta.width}
              height={meta.height}
              loading="lazy"
              decoding="async"
            />
          </Link>
          <figcaption>
            <PhotoCredit plantId={plant.id} image={image} />
          </figcaption>
        </figure>
        <h2>
          <Link href={href}>{plant.common_name}</Link>
        </h2>
        <p className="scientific">{plant.scientific_name}</p>
        <ul className="chips" aria-label={`${plant.common_name} labels`}>
          <li className="chip">{`Care level: ${careLabel(plant.care_level)}`}</li>
          <SafetyChip
            verdict={pet}
            safeText="Pet-safe"
            toxicText="Caution: toxic to pets"
            unknownText="Pets: Safety unknown"
          />
          <SafetyChip
            verdict={kid}
            safeText="Kid-safe"
            toxicText="Caution: toxic to kids"
            unknownText="Kids: Safety unknown"
          />
        </ul>
      </article>
    </li>
  );
}

export default function PlantsPage() {
  const list = sortedPlants();
  const url = `${SITE_URL}${PAGE_PATH}`;
  const facts: PlantFilterFact[] = list.map((plant) => ({
    id: plant.id,
    pet: safetyVerdict([plant.pet_safety?.cats, plant.pet_safety?.dogs]),
    kid: safetyVerdict(plant.human_safety?.humans),
    lowLight: plant.light.includes("low"),
    care: plant.care_level ?? "",
  }));
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: list.length,
      itemListElement: list.map((plant, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: plant.common_name,
        url: `${SITE_URL}/plants/${plant.id}/`,
      })),
    },
  };

  return (
    <main className="wrap wrap-catalog" id="content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1>{PAGE_TITLE}</h1>
      {/* TODO(content editor): replace this catalog intro. It is a placeholder, not final copy. */}
      <p className="placeholder">
        <strong>TODO(content editor): </strong>
        Catalog intro placeholder.
      </p>
      <PlantFilters facts={facts} careLevels={careLevelsIn(list)}>
        {list.map((plant) => (
          <PlantCard key={plant.id} plant={plant} />
        ))}
      </PlantFilters>
    </main>
  );
}
