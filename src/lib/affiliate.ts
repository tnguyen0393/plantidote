/**
 * Affiliate programs are not approved. Both switches stay off until
 * Affiliate & Compliance Ops says a program is live.
 *
 * AFFILIATE_LINKS_LIVE — one switch for “affiliate links are live.”
 * It drives two places:
 * - About: the “How Plantidote makes money” paragraph. Off uses the
 *   planned-links wording. On uses the live-links wording.
 * - Footer: the “uses affiliate links and may earn a commission”
 *   sentence. Off hides that sentence. On shows it. The footer nav
 *   links stay either way.
 * Turn this on only after the first program is approved.
 *
 * AMAZON_ASSOCIATES_ACTIVE — append “As an Amazon Associate I earn
 * from qualifying purchases.” to the About money paragraph, show the
 * Amazon paragraph on /disclosure/, and append the same sentence above
 * an Amazon link. Turn on only after Amazon Associates is approved and
 * an Amazon link is live. The sentence must stay exact.
 */
export const AFFILIATE_LINKS_LIVE = false;
export const AMAZON_ASSOCIATES_ACTIVE = false;

/** Required Amazon Associates sentence. Do not shorten or reword it. */
export const AMAZON_ASSOCIATE_SENTENCE = "As an Amazon Associate I earn from qualifying purchases.";

const MONEY_PLANNED =
  "We plan to link to plant shops through affiliate programs. When those links go live, we may earn a commission if you buy through one, at no extra cost to you.";
const MONEY_LIVE =
  "Some links to plant shops are affiliate links. If you buy through one, we may earn a commission, at no extra cost to you.";
const MONEY_SHARED =
  "Commissions never decide which plant the quiz matches you with or what we say about a plant.";

export type MoneyParagraph = {
  heading: "How Plantidote makes money.";
  beforeLink: string;
  href: "/disclosure/";
  linkLabel: "full disclosure";
  afterLink: string;
};

/** About-page money paragraph. Normal body text, not a footnote. */
export function howPlantidoteMakesMoney(linksLive: boolean, amazon: boolean): MoneyParagraph {
  const offer = linksLive ? MONEY_LIVE : MONEY_PLANNED;
  return {
    heading: "How Plantidote makes money.",
    beforeLink: `Plantidote is free to use. ${offer} ${MONEY_SHARED} Read our`,
    href: "/disclosure/",
    linkLabel: "full disclosure",
    afterLink: amazon ? `. ${AMAZON_ASSOCIATE_SENTENCE}` : ".",
  };
}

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
