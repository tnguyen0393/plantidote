import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <nav aria-label="Footer" className="footer-nav">
          <Link href="/plants/">Browse all plants</Link>
          <Link href="/guides/">Care guides</Link>
        </nav>
      </div>
    </footer>
  );
}
