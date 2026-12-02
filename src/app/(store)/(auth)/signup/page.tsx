import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };
export default function Page() {
  return <><h1 className="display mb-8 text-4xl">Create an account</h1><Suspense fallback={<div className="pulse h-96" />}><SignupForm /></Suspense></>;
}
