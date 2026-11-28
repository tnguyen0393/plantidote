import type { Metadata } from "next";
import Link from "next/link";
import PhotoCredit from "@/components/PhotoCredit";
import PlantFilters, { type PlantFilterFact } from "@/components/PlantFilters";
import SafetyChip from "@/components/SafetyChip";
import imageMeta from "@/data/image-meta.json";
import plants from "@/data/plants.json";
import { careLabel } from "@/lib/format";
import { safetyLabel, safetyVerdict } from "@/lib/safety-label";
import { SITE_URL } from "@/lib/site";

const PAGE_PATH = "/plants/";
const PAGE_H1 = "All plants";
const PAGE_TITLE = "All Indoor Plants: Care Levels and Pet & Kid Labels";
const PAGE_DESCRIPTION =
  "Browse every indoor plant in the Plantidote catalog, with a photo, a care level (easy, moderate or challenging) and pet and kid labels.";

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

function PlantCard({ plant }: { plant: Plant }) {
  const image = plant.images[0];
  const meta = imageMeta[plant.id as keyof typeof imageMeta];
  if (!image || !meta) {
    throw new Error(`Missing hero image for ${plant.id}`);
  }
  const href = `/plants/${plant.id}/`;
  const pet = safetyLabel("pets", plant.pet_safety);
  const kid = safetyLabel("kids", plant.human_safety);
  const lowLight = plant.light.includes("low");
  return (
    <li
      className="plant-card"
      data-pet={safetyVerdict([plant.pet_safety?.cats, plant.pet_safety?.dogs])}
      data-kid={safetyVerdict(plant.human_safety?.humans)}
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
          <SafetyChip label={pet} />
          <SafetyChip label={kid} />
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
      <h1>{PAGE_H1}</h1>
      <p>
        Every indoor plant in our catalog, in one place. Each card shows a photo, the plant&apos;s care
        level, and labels for pets and kids. Open a plant to see its light, water, size and humidity,
        plus the sources behind each fact.
      </p>
      <p>
        Care levels run Easy, Moderate and Challenging. Easy plants shrug off a missed watering.
        Moderate ones like a routine and a little attention. Challenging ones are project plants: a
        gorgeous payoff, but they notice when you slack. Use the Care level filter to find the kind of
        plant you actually want.
      </p>
      <p>
        Safety labels play it cautious. We call a plant pet-safe or kid-safe only when our sources say
        so, and if we can&apos;t confirm it, we don&apos;t label it safe. Every plant page lists its sources
        and when we last checked them.
      </p>
      <p>
        Not sure where to start? <Link href="/quiz/">Take the quiz</Link> for a personality type and
        plant picks matched to your light, pets, kids, space and travel.
      </p>
      <PlantFilters facts={facts} careLevels={careLevelsIn(list)}>
        {list.map((plant) => (
          <PlantCard key={plant.id} plant={plant} />
        ))}
      </PlantFilters>
    </main>
  );
}
