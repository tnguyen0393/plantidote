"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import catalog from "@/data/catalog.json";
import penaltyTable from "@/data/penalty/b5h-53.json";
import questions from "@/data/questions.json";
import types from "@/data/types.json";
import { PICKS_UPDATED_NOTE, RETAKE_BUTTON_LABEL, RETAKE_BUTTON_SOFT_LABEL, RETAKE_SOFT_HELP } from "@/lib/quiz-copy";
import { fallbackNote } from "@/lib/fallback-copy";
import { canonicalResultUrl, parseResultUrl, resolveResultUrl } from "@/lib/resolve-v41";
import { type AnswerRecord, type PlantRecordV4, type TypeRecordV4 } from "@/lib/scorer-v4";
import { R_MAX, type PenaltyTable } from "@/lib/scorer-v41";
import { slugForType } from "@/lib/site";
import { lightLabel, waterLabel } from "@/lib/format";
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

type ShownPick = CatalogPlant & {
  care_level: string;
  care_label: string;
  care_badge: string;
  care_copy: string;
};

type Ready = {
  kind: "ready";
  search: string;
  picks: ShownPick[];
  note: string | null;
  tip: string | null;
  status: string;
  names: string[];
  legacyRescored: boolean;
  retakeHref: string;
  retakeSoft: boolean;
};

type State = { kind: "empty" } | { kind: "invalid" } | { kind: "redirect"; href: string } | { kind: "scoring" } | Ready;

function subscribe(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

const penalty = penaltyTable as PenaltyTable;

export default function ResultPicks({
  typeId,
  slug,
  familyById,
}: {
  typeId: string;
  slug: string;
  familyById: Record<string, string>;
}) {
  const router = useRouter();
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  const parsed = useMemo(() => parseResultUrl(search, questions), [search]);
  const [ready, setReady] = useState<Ready | null>(null);

  useEffect(() => {
    if (parsed.kind !== "ok") return;
    let cancel = false;
    resolveResultUrl(search, {
      plants: catalog.map((plant) => ({ ...plant, family: familyById[plant.id] })) as PlantRecordV4[],
      questions,
      types: types as TypeRecordV4[],
      answerMap: answerById,
      penalty,
    }).then((resolved) => {
      if (cancel || resolved.kind !== "ok") return;
      const result = resolved.result;
      if (result.result_type !== typeId) {
        router.replace(`/result/${slugForType(result.result_type)}/${search}`);
        return;
      }
      const picks = result.picks.flatMap((pick) => {
        const plant = byId.get(pick.id);
        if (!plant) return [];
        return [{ ...plant, ...pick }];
      });
      setReady({
        kind: "ready",
        search,
        picks,
        note: fallbackNote(result),
        tip: result.long_absence_tip_message,
        status: result.status,
        names: picks.slice(0, 3).map((plant) => plant.common_name),
        legacyRescored: resolved.legacy_rescored,
        retakeHref: canonicalResultUrl(slug, resolved.a, Math.min(resolved.r + 1, R_MAX)),
        retakeSoft: !result.next_retake_has_new,
      });
    });
    return () => {
      cancel = true;
    };
  }, [familyById, parsed, router, search, slug, typeId]);

  const type = types.find((item) => item.id === typeId && item.live !== false);
  if (!type) return null;

  const state: State =
    parsed.kind === "empty"
      ? { kind: "empty" }
      : parsed.kind === "invalid"
        ? { kind: "invalid" }
        : ready?.search === search
          ? ready
          : { kind: "scoring" };

  return (
    <section className="picks" aria-label="Plant picks">
      {state.kind === "scoring" ? <p>Finding plants…</p> : null}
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
          {state.legacyRescored ? (
            <p className="callout" data-notice="picks-updated">
              {PICKS_UPDATED_NOTE}
            </p>
          ) : null}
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
                      <p className={`care-badge care-${plant.care_level}`}>
                        <span aria-hidden="true">{plant.care_badge}</span>
                        <span>{plant.care_label}</span>
                      </p>
                      <p className="care-copy">{plant.care_copy}</p>
                      <p className="meta">
                        {plant.light.map(lightLabel).join(", ")} · {waterLabel(plant.water_need)} water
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
          <div className="quiz-actions">
            <a
              className={state.retakeSoft ? "btn btn-soft" : "btn"}
              href={state.retakeHref}
              aria-describedby={state.retakeSoft ? "retake-help" : undefined}
            >
              {state.retakeSoft ? RETAKE_BUTTON_SOFT_LABEL : RETAKE_BUTTON_LABEL}
            </a>
            {state.retakeSoft ? (
              <p id="retake-help" className="retake-help">
                {RETAKE_SOFT_HELP}
              </p>
            ) : null}
          </div>
          <Disclosure />
          <AffiliateLink />
          <ShareCards slug={slug} name={type.name} blurb={type.blurb} picks={state.names} />
        </>
      ) : null}
    </section>
  );
}
