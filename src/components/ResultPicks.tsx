"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import catalog from "@/data/catalog.json";
import questions from "@/data/questions.json";
import types from "@/data/types.json";
import { fallbackNote } from "@/lib/fallback-copy";
import { score, type AnswerRecord, type PlantRecord, type TypeRecord } from "@/lib/scorer";
import { slugForType } from "@/lib/site";
import { careLabel, lightLabel, waterLabel } from "@/lib/format";
import { safetyLabel } from "@/lib/safety-label";
import AffiliateLink from "./AffiliateLink";
import SafetyChip from "./SafetyChip";
import Disclosure from "./Disclosure";
import PhotoCredit from "./PhotoCredit";
import ShareCards from "./ShareCards";

type CatalogPlant = (typeof catalog)[number];

const byId = new Map(catalog.map((plant) => [plant.id, plant]));
const answerById: Record<string, AnswerRecord> = {};
for (const question of questions) {
  for (const answer of question.answers) answerById[answer.id] = answer as AnswerRecord;
}
const questionOrder = questions.map((question) => new Set(question.answers.map((answer) => answer.id)));

type State =
  | { kind: "empty" }
  | { kind: "invalid" }
  | { kind: "redirect"; href: string }
  | {
      kind: "ready";
      picks: CatalogPlant[];
      note: string | null;
      tip: string | null;
      status: string;
      names: string[];
    };

function subscribe(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function readResult(search: string, typeId: string): State {
  const raw = new URLSearchParams(search).get("a");
  if (!raw) return { kind: "empty" };
  const ids = raw.split(",").filter(Boolean);
  if (ids.length !== questions.length || ids.some((id, index) => !questionOrder[index]?.has(id))) {
    return { kind: "invalid" };
  }
  const result = score(
    ids,
    catalog as unknown as PlantRecord[],
    "production",
    answerById,
    types as TypeRecord[],
  );
  if (result.result_type !== typeId) {
    return { kind: "redirect", href: `/result/${slugForType(result.result_type)}/?a=${ids.join(",")}` };
  }
  const picks = result.top_plants
    .map((id) => byId.get(id))
    .filter((plant): plant is CatalogPlant => Boolean(plant));
  return {
    kind: "ready",
    picks,
    note: fallbackNote(result),
    tip: result.long_absence_tip_message,
    status: result.status,
    names: picks.slice(0, 3).map((plant) => plant.common_name),
  };
}

export default function ResultPicks({ typeId, slug }: { typeId: string; slug: string }) {
  const router = useRouter();
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  const state = useMemo(() => readResult(search, typeId), [search, typeId]);
  const type = types.find((item) => item.id === typeId);

  useEffect(() => {
    if (state.kind === "redirect") router.replace(state.href);
  }, [router, state]);

  if (!type) return null;

  return (
    <section className="picks" aria-label="Plant picks">
      {state.kind === "redirect" ? <p>Opening your result…</p> : null}
      {state.kind === "empty" ? (
        <p>
          <Link href="/quiz/">Start the quiz</Link> to see plant picks.
        </p>
      ) : null}
      {state.kind === "invalid" ? (
        <p>
          Those answers could not be read. <Link href="/quiz/">Take the quiz</Link> again.
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <>
          {state.tip ? <p className="callout">{state.tip}</p> : null}
          {state.note ? <p className="tough">{state.note}</p> : null}
          <h2 id="picks-heading">{state.status === "ok" ? "Top picks" : "Plants that fit"}</h2>
          {state.picks.length ? (
            <ol className="pick-list">
              {state.picks.map((plant) => (
                <li key={plant.id}>
                  <article className="pick-card">
                    {plant.image ? (
                      <img
                        src={plant.image.src}
                        alt={plant.image.alt}
                        width={plant.image.width}
                        height={plant.image.height}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : null}
                    <div>
                      <h3>
                        <Link href={`/plants/${plant.id}/`}>{plant.common_name}</Link>
                      </h3>
                      <p className="meta">
                        {careLabel(plant.care_level)} care · {plant.light.map(lightLabel).join(", ")} ·{" "}
                        {waterLabel(plant.water_need)} water
                      </p>
                      <ul className="chips" aria-label={`${plant.common_name} labels`}>
                        <SafetyChip label={safetyLabel("pets", plant.pet_safety)} />
                        <SafetyChip label={safetyLabel("kids", plant.human_safety)} />
                      </ul>
                      {plant.image ? <PhotoCredit plantId={plant.id} image={plant.image} /> : null}
                    </div>
                  </article>
                </li>
              ))}
            </ol>
          ) : null}
          <Disclosure />
          <AffiliateLink />
          <ShareCards slug={slug} name={type.name} blurb={type.blurb} picks={state.names} />
        </>
      ) : null}
    </section>
  );
}
