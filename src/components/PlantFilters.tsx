"use client";

import { useState, type ReactNode } from "react";
import type { SafetyVerdict } from "@/lib/safety-label";
import { careLabel } from "@/lib/format";

export type PlantFilterFact = {
  id: string;
  pet: SafetyVerdict;
  kid: SafetyVerdict;
  lowLight: boolean;
  care: string;
};

type Props = {
  facts: PlantFilterFact[];
  careLevels: string[];
  children: ReactNode;
};

/**
 * Filters are client-side. The plant list is server-rendered, so with
 * JavaScript off every card stays visible.
 */
export default function PlantFilters({ facts, careLevels, children }: Props) {
  const [petSafe, setPetSafe] = useState(false);
  const [kidSafe, setKidSafe] = useState(false);
  const [lowLight, setLowLight] = useState(false);
  const [care, setCare] = useState("");

  const shown = facts.filter((fact) => {
    if (petSafe && fact.pet !== "safe") return false;
    if (kidSafe && fact.kid !== "safe") return false;
    if (lowLight && !fact.lowLight) return false;
    if (care && fact.care !== care) return false;
    return true;
  }).length;

  return (
    <div
      className="plant-catalog"
      data-filter-pet={petSafe ? "safe" : "any"}
      data-filter-kid={kidSafe ? "safe" : "any"}
      data-filter-low={lowLight ? "true" : "any"}
      data-filter-care={care || "any"}
    >
      <noscript>
        <p>Filters need JavaScript. Every plant is listed below.</p>
      </noscript>
      <fieldset className="filters">
        <legend>Filter plants</legend>
        <div className="filter-row">
          <label>
            <input
              type="checkbox"
              checked={petSafe}
              onChange={(event) => setPetSafe(event.target.checked)}
            />
            Pet-safe
          </label>
          <label>
            <input
              type="checkbox"
              checked={kidSafe}
              onChange={(event) => setKidSafe(event.target.checked)}
            />
            Kid-safe
          </label>
          <label>
            <input
              type="checkbox"
              checked={lowLight}
              onChange={(event) => setLowLight(event.target.checked)}
            />
            Low light
          </label>
          {careLevels.length > 0 ? (
            <label>
              Care level{" "}
              <select value={care} onChange={(event) => setCare(event.target.value)}>
                <option value="">Any</option>
                {careLevels.map((level) => (
                  <option key={level} value={level}>
                    {careLabel(level)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </fieldset>
      <p className="filter-status" aria-live="polite" aria-atomic="true">
        {`Showing ${shown} of ${facts.length} plants`}
      </p>
      {shown === 0 ? <p>No plants match these filters.</p> : null}
      <ul className="plant-grid" role="list">
        {children}
      </ul>
    </div>
  );
}
