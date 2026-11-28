import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <nav aria-label="Footer">
          <Link href="/plants/">Browse all plants</Link>
        </nav>
      </div>
    </footer>
  );
}
