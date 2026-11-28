import type { Metadata } from "next";
import Link from "next/link";
import { AMAZON_ASSOCIATES_ACTIVE } from "@/lib/affiliate";
import { SITE_URL } from "@/lib/site";

const PAGE_PATH = "/disclosure/";
const PAGE_TITLE = "Affiliate disclosure";
const PAGE_DESCRIPTION =
  "Plantidote is a plant quiz and care site. Some links on this site are affiliate links. That means if you click a link and buy something, we may earn a commission. You do not pay more because you used our link.";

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

export default function DisclosurePage() {
  return (
    <main className="wrap" id="content">
      <h1>Affiliate disclosure</h1>
      <p>
        <strong>Effective date: EFFECTIVE_DATE</strong>
      </p>
      <p>
        Plantidote is a plant quiz and care site. Some links on this site are affiliate links. That means if you
        click a link and buy something, we may earn a commission. You do not pay more because you used our link.
      </p>
      <p>
        We recommend plants that match the quiz or the care guide you are reading. A commission does not change the
        plant’s price, and it is not a payment for a positive review.
      </p>
      <p>
        If a page has affiliate links, you will also see a short disclosure just above those links. Please do not
        rely only on this page or on the site footer.
      </p>
      {/*
        Amazon Associates paragraph. Rendered only when AMAZON_ASSOCIATES_ACTIVE is true
        (src/lib/affiliate.ts). Off until Amazon Associates is approved and an Amazon link is live.
        The quoted sentence must stay exact.
      */}
      {AMAZON_ASSOCIATES_ACTIVE ? (
        <>
          <p>
            <strong>Amazon Associates.</strong> As an Amazon Associate I earn from qualifying purchases.
          </p>
          <p>
            That sentence is required by the Amazon Associates Operating Agreement. Amazon is a separate seller
            from the nurseries we also link to. Qualifying purchases are defined by Amazon, not by us.
          </p>
        </>
      ) : null}
      <p>
        <strong>Other programs.</strong> We may also earn a commission from other retailers — including plant shops
        and marketplaces — when you buy through a link we place on a result or plant page. Those links are marked
        as affiliate links in the disclosure on the page.
      </p>
      <p>
        If you have questions about this disclosure, email CONTACT_EMAIL or use the details on our{" "}
        <Link href="/contact/">Contact</Link> page.
      </p>
      <p>
        See also our <Link href="/privacy/">Privacy policy</Link>.
      </p>
    </main>
  );
}
