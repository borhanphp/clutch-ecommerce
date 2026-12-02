"use client";

export default function StoreError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap flex flex-col items-start gap-5 py-24">
      <h1 className="display text-4xl">This page didn&apos;t load</h1>
      <p className="max-w-prose text-soft">The store couldn&apos;t be reached. Your bag is saved on this device, so nothing is lost.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
