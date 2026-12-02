import Link from "next/link";

export default function NotFound() {
  return (
    <main className="store wrap flex grow flex-col items-start justify-center gap-5 py-24">
      <h1 className="display text-4xl sm:text-6xl">We can&apos;t find that page</h1>
      <p className="max-w-prose text-soft">It may have moved, or the product may no longer be on sale.</p>
      <Link href="/shop" className="btn">Browse everything</Link>
    </main>
  );
}
