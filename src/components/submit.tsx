"use client";

import { useFormStatus } from "react-dom";

export function Submit({ children, busy, className = "btn" }: { children: React.ReactNode; busy?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{pending && busy ? busy : children}</button>;
}
