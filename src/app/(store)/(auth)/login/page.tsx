import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export default function Page() {
  return <><h1 className="display mb-8 text-4xl">Sign in</h1><Suspense fallback={<div className="pulse h-72" />}><LoginForm /></Suspense></>;
}
