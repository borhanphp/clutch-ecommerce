import type { Metadata } from "next";
import { ForgotForm } from "../forms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };
export default function Page() {
  return <><h1 className="display mb-8 text-4xl">Reset your password</h1><ForgotForm /></>;
}
