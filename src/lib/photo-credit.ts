/**
 * Whether to append ", resized" to a photo credit.
 * The site copy was resized when the Commons original was over 1600px.
 * Skip when the record's modifications already include "resized", or the
 * attribution already says it, so the word never appears twice.
 */
export function creditAddsResized(
  siteResized: boolean,
  attributionText: string,
  modifications?: readonly string[] | null,
): boolean {
  if (!siteResized) return false;
  if (modifications?.includes("resized")) return false;
  if (/\bresized\b/i.test(attributionText)) return false;
  return true;
}

export function resizedCreditSuffix(
  siteResized: boolean,
  attributionText: string,
  modifications?: readonly string[] | null,
): "" | ", resized" {
  return creditAddsResized(siteResized, attributionText, modifications) ? ", resized" : "";
}
