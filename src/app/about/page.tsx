import type { Metadata } from "next";
import Link from "next/link";
import { AFFILIATE_LINKS_LIVE, AMAZON_ASSOCIATES_ACTIVE, howPlantidoteMakesMoney } from "@/lib/affiliate";
import { SITE_URL } from "@/lib/site";

const PAGE_PATH = "/about/";
const PAGE_TITLE = "About Plantidote: The Quiz, Catalog, and Sources";
const PAGE_DESCRIPTION =
  "A plant personality quiz and indoor plant catalog for every level of plant lover. How our picks work, how we source safety data, and who runs the site.";

function MoneyParagraph({ linksLive, amazon }: { linksLive: boolean; amazon: boolean }) {
  const copy = howPlantidoteMakesMoney(linksLive, amazon);
  return (
    <p>
      <strong>{copy.heading}</strong> {copy.beforeLink} <Link href={copy.href}>{copy.linkLabel}</Link>{copy.afterLink}
    </p>
  );
}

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

export default function AboutPage() {
  return (
    <main className="wrap" id="content">
      <h1>About Plantidote</h1>
      <p>
        Plantidote is a plant personality quiz and a catalog of indoor plants. You get a personality type, plus
        plant picks for your home, each labeled Easy, Moderate, or Challenging care.
      </p>
      <p>
        It&apos;s for plant lovers of every level — people starting out, people with a shelf already full, and
        everyone in between. You can <Link href="/quiz/">take the quiz</Link> or{" "}
        <Link href="/plants/">browse the catalog</Link>.
      </p>
      <h2>How picks work</h2>
      <p>Your personality type is the fun result. Your plant picks are a separate step.</p>
      <p>
        The quiz starts with must-haves from your answers: how much light you have, whether pets or visiting kids
        might nibble, how often you&apos;re away, and how much space you have. Any plant that doesn&apos;t safely
        meet those must-haves is out. We don&apos;t loosen those rules to fill a list, even if that means we show
        fewer than five plants.
      </p>
      <p>
        Care time doesn&apos;t rule a plant out. Every pick shows its care level instead. Easy plants shrug off a
        missed watering. Moderate ones like a routine and a little attention. Challenging ones are project plants:
        a gorgeous payoff, but they notice when you slack.
      </p>
      <p>
        The plants that remain are then ranked for a good fit with your answers and your personality type.
        That&apos;s why two people who get the same type can still see different plants.
      </p>
      <h2>How we source safety data</h2>
      <p>
        We don&apos;t test plants ourselves. Each record cites published sources, and every plant page lists them,
        along with when we last checked.
      </p>
      <p>
        Pet labels usually come from the ASPCA. Care facts and many safety labels come from university extension
        and botanical-garden pages — most often NC State&apos;s Plant Toolbox, and also sources like UConn,
        Clemson, UC Davis, and the Missouri Botanical Garden. Some safety records also cite poison-control lists.
      </p>
      <p>
        We fail closed. A plant isn&apos;t labeled pet-safe or kid-safe unless a source confirms it. If we
        can&apos;t confirm kid safety, we show <strong>Kid safety not confirmed</strong> instead of calling the
        plant safe.
      </p>
      <p>
        This is not medical or veterinary advice. If a child or pet has eaten a plant, contact poison control or a
        veterinarian.
      </p>
      <h2>Who runs Plantidote</h2>
      <p>Plantidote is run by Tien Nguyen.</p>
      <MoneyParagraph linksLive={AFFILIATE_LINKS_LIVE} amazon={AMAZON_ASSOCIATES_ACTIVE} />
    </main>
  );
}
