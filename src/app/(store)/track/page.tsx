import type { Metadata } from "next";
import { TrackForm } from "./track-form";

export const metadata: Metadata = { title: "Track an order" };

export default function TrackPage() {
  return (
    <div className="wrap max-w-3xl pt-12 pb-24">
      <h1 className="display mb-6 text-4xl sm:text-5xl">Track an order</h1>
      <TrackForm />
    </div>
  );
}
