import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap" id="content">
      <h1>Page not found</h1>
      <p>
        <Link href="/">Back to Plantidote</Link>
      </p>
    </main>
  );
}
