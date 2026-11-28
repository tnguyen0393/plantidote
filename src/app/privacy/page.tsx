import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

const PAGE_PATH = "/privacy/";
const PAGE_TITLE = "Privacy policy";
const PAGE_DESCRIPTION =
  "Plantidote is a static website about indoor plants and a plant personality quiz. This page explains what information is involved when you use the site.";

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

export default function PrivacyPage() {
  return (
    <main className="wrap" id="content">
      <h1>Privacy policy</h1>
      <p>
        <strong>Effective date: EFFECTIVE_DATE</strong>
      </p>
      <p>
        Plantidote (<a href={`${SITE_URL}/`}>{`${SITE_URL}/`}</a>) is a static website about indoor plants and a
        plant personality quiz. This page explains what information is involved when you use the site.
      </p>
      <h2>What this site is — and isn’t</h2>
      <p>This site has no user accounts, no sign-in, and no forms that send your answers or contact details to us. We do not run a member database.</p>
      <p>
        When you take the quiz, your answers are scored in your browser. They are not submitted to a Plantidote
        server or account. When you finish, the site shows a result page whose address can include your answer IDs
        in the query string (the <code>?a=</code> part of the link). If you refresh, bookmark, or share that link,
        those IDs are part of the page address. Like any other page URL, that address can appear in our host’s
        request logs (see below). We do not keep a separate quiz-answers database.
      </p>
      <p>
        If you email us at CONTACT_EMAIL, we will receive whatever you include in that message, and we will use it
        only to reply or to handle your request.
      </p>
      <h2>Hosting (Cloudflare Pages)</h2>
      <p>
        The site is hosted on Cloudflare Pages. When your browser requests a page, Cloudflare may log ordinary
        request information — such as the page address, your IP address, the date and time, and your browser type —
        in order to serve the site, keep it secure, and diagnose problems. That is described in{" "}
        <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare’s Privacy Policy</a>.
      </p>
      <p>
        Cloudflare’s responses also include standard network-error logging headers that report to Cloudflare. That
        is part of how Cloudflare runs its network. It is not an analytics product we added, and it is not
        Cloudflare Web Analytics.
      </p>
      {/*
        Cloudflare Web Analytics was not present on the live site as of 27 November 2026 (no
        static.cloudflareinsights.com beacon, and no Google Analytics or similar scripts). If Web Analytics is
        ever enabled, add a short section here that says so, explains that it measures visits, and links to
        Cloudflare’s privacy policy. Do not publish that section until the beacon is actually on the site.
      */}
      <h2>Cookies, analytics, and fonts</h2>
      <p>
        We checked the live homepage, quiz, a result page, a plant page, and the site’s public JavaScript and CSS
        on 27 November 2026. We found:
      </p>
      <ul>
        <li>
          No cookies set by Plantidote itself (the pages we requested did not send a <code>Set-Cookie</code>{" "}
          header, and the site’s scripts do not write <code>document.cookie</code>).
        </li>
        <li>
          No use of the browser’s <code>localStorage</code> or <code>sessionStorage</code> in those scripts.
        </li>
        <li>No Cloudflare Web Analytics beacon, no Google Analytics, and no other third-party analytics, ads, or embeds.</li>
        <li>No third-party fonts. The site serves its own fonts from /fonts/ on this domain.</li>
      </ul>
      <p>
        The site’s JavaScript does use in-memory state and the browser’s history to move between questions and
        results. That stays on your device unless you request or share a result URL as described above.
      </p>
      <h2>Affiliate links</h2>
      <p>
        Plantidote does not set affiliate cookies. Once affiliate programs are approved, some links on result pages
        and plant pages will go to retailers through affiliate networks, including Awin, ShareASale, Impact, and
        Amazon Associates.
      </p>
      <p>
        If you click one of those links, the network or the retailer — not Plantidote — may set a cookie or similar
        technology on their site so they can attribute a purchase to the click. Whether a cookie is set, and for
        how long, is up to them. You can read their policies here:
      </p>
      <ul>
        <li>
          <a href="https://www.awin.com/us/privacy">Awin Privacy Policy</a> (Awin also publishes a{" "}
          <a href="https://privacy.awin.com/">cookie list</a>)
        </li>
        <li>
          ShareASale (now part of Awin): the same <a href="https://www.awin.com/us/privacy">Awin Privacy Policy</a>.
          ShareASale’s former privacy-policy URLs redirect there.
        </li>
        <li>
          <a href="https://impact.com/privacy-policy/">impact.com Privacy Policy</a>
        </li>
        <li>
          <a href="https://www.amazon.com/gp/help/customer/display.html?nodeId=468496">Amazon.com Privacy Notice</a>{" "}
          (Amazon Associates is covered by Amazon’s privacy notice, not a separate Associates-only policy)
        </li>
      </ul>
      <p>
        We will only add a live affiliate link after the matching program is approved. Until then, those links and
        cookies are not in use on this site.
      </p>
      <h2>US state privacy rights</h2>
      <p>
        We do not sell personal information in the ordinary sense: we do not have a customer list, and we do not
        sell your name, email, or browsing data. Affiliate cookies, when they exist, are set by the networks or
        retailers after you click through, not by us.
      </p>
      <p>
        Some US state laws, including the CCPA/CPRA in California, use the words “sale” and “share” more broadly.
        This policy is a plain-language description of what the site does; it is not a formal legal determination
        under those statutes. If a privacy law that applies to you gives you a right to know, correct, or delete
        personal information, email CONTACT_EMAIL. We will do our best to help with what we actually hold, which is
        very little.
      </p>
      <h2>Children</h2>
      <p>
        This site is for a general audience of plant lovers. It is not directed at children under 13, and we do not
        knowingly collect personal information from children under 13.
      </p>
      <h2>Changes</h2>
      <p>
        If we change this policy, we will post the updated text on this page and change the effective date. If we
        add something that collects more information — for example an analytics tool or a contact form — we will
        describe it here before or when it goes live.
      </p>
      <h2>Contact</h2>
      <p>Questions about this policy: CONTACT_EMAIL.</p>
      <p>
        You can also use the details on our <Link href="/contact/">Contact</Link> page.
      </p>
    </main>
  );
}
