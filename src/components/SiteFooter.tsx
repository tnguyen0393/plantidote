import Link from "next/link";
import { AFFILIATE_LINKS_LIVE } from "@/lib/affiliate";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        {AFFILIATE_LINKS_LIVE ? (
          <p>
            Plantidote uses affiliate links and may earn a commission if you buy through them, at no extra cost to
            you. <Link href="/disclosure/">Full disclosure</Link>. <Link href="/privacy/">Privacy</Link>.
          </p>
        ) : null}
        <nav aria-label="Footer">
          <Link href="/plants/">Browse all plants</Link>
          <Link href="/about/">About</Link>
          <Link href="/contact/">Contact</Link>
          <Link href="/privacy/">Privacy</Link>
          <Link href="/disclosure/">Disclosure</Link>
        </nav>
      </div>
    </footer>
  );
}
