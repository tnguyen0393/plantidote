import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

const PAGE_PATH = "/contact/";
const PAGE_TITLE = "Contact Plantidote";
const PAGE_DESCRIPTION =
  "Write to Plantidote with questions, plant-data corrections, or partnership ideas. This inbox is not an emergency line for plant poisoning.";

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}${PAGE_PATH}` },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}${PAGE_PATH}`,
  },
};

export default function ContactPage() {
  return (
    <main className="wrap" id="content">
      <h1>Contact Plantidote</h1>
      <p>Have a question, a correction, or a partnership idea? Write to [CONTACT_EMAIL].</p>
      <p>
        If you think a plant fact is wrong, please include a source we can check — a university extension page, a
        poison-control list, or another published reference. We&apos;re glad to hear about it.
      </p>
      <p>
        This inbox is not an emergency line. If a child or pet has eaten a plant, contact poison control or a
        veterinarian. Don&apos;t wait for a reply from us.
      </p>
      <p>
        Looking for a plant, not an inbox? <Link href="/quiz/">Take the quiz</Link> or{" "}
        <Link href="/plants/">browse the catalog</Link>.
      </p>
    </main>
  );
}
