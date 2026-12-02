"use client";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="display text-3xl">This page didn&apos;t load</h1>
      <p className="max-w-prose text-soft">The database couldn&apos;t be reached, or it&apos;s missing the latest migrations.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
