import Link from "next/link";
import { AMAZON_ASSOCIATES_ACTIVE, activeAffiliateOffers, type AffiliateOffer } from "@/lib/affiliate";

/**
 * In-context disclosure plus buy links, in normal body text.
 * Renders nothing unless the page has an active affiliate link.
 * Plant pages and result pages pass no offers today.
 */
export default function AffiliateLinks({ offers = [] }: { offers?: readonly AffiliateOffer[] }) {
  const active = activeAffiliateOffers(offers);
  if (active.length === 0) return null;
  const amazon =
    AMAZON_ASSOCIATES_ACTIVE && active.some((offer) => offer.program === "Amazon Associates");
  return (
    <div className="affiliate">
      <p>
        This page contains affiliate links. If you buy through one, Plantidote may earn a commission, at no extra
        cost to you. <Link href="/disclosure/">Full disclosure</Link>.
        {amazon ? " As an Amazon Associate I earn from qualifying purchases." : null}
      </p>
      <ul>
        {active.map((offer) => (
          <li key={`${offer.program}:${offer.href}`}>
            <a href={offer.href} rel="sponsored nofollow noopener" target="_blank">
              {offer.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
