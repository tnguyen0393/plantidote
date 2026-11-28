import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link href="/" className="wordmark">
          Plantidote
        </Link>
        <nav aria-label="Site">
          <Link href="/quiz/">Quiz</Link>
        </nav>
      </div>
    </header>
  );
}
