/**
 * Affiliate programs are not approved. Both switches stay off until
 * Affiliate & Compliance Ops says a program is live.
 *
 * SHOW_FOOTER_AFFILIATE_NOTICE — footer sentence that the site uses
 * affiliate links and may earn a commission. Turn on only after the
 * first program is approved. The footer links stay either way.
 *
 * AMAZON_ASSOCIATES_ACTIVE — the Amazon Associates paragraph on
 * /disclosure/, and the same required sentence above an Amazon link.
 * Turn on only after Amazon Associates is approved and an Amazon link
 * is live. The sentence must stay exact.
 */
export const SHOW_FOOTER_AFFILIATE_NOTICE = false;
export const AMAZON_ASSOCIATES_ACTIVE = false;

export type AffiliateOffer = {
  href: string;
  label: string;
  program: string;
  status: "pending_approval" | "active";
};

function isDirectProductUrl(href: string): boolean {
  if (!href || href.startsWith("/")) return false;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const path = url.pathname.replace(/\/$/, "");
  return path !== "/go" && !path.startsWith("/go/") && path !== "/out" && !path.startsWith("/out/") && path !== "/redirect" && !path.startsWith("/redirect/");
}

/** Offers that may be rendered. Pending, relative, and cloaked URLs are dropped. */
export function activeAffiliateOffers(offers: readonly AffiliateOffer[]): AffiliateOffer[] {
  return offers.filter((offer) => offer.status === "active" && isDirectProductUrl(offer.href));
}
