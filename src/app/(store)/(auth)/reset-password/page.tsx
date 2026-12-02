import type { Metadata } from "next";
import { ResetForm } from "../forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export default function Page() {
  return <><h1 className="display mb-8 text-4xl">Choose a new password</h1><ResetForm /></>;
}
