import type { InputHTMLAttributes, ReactNode } from "react";

export function Field({ label, error, hint, id, className = "", children, ...input }: {
  label: string; error?: string; hint?: string; id: string; className?: string; children?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      {children ?? <input id={id} name={id} className="input" aria-invalid={!!error} aria-describedby={note} {...input} />}
      {error ? <p id={`${id}-error`} className="mt-1 text-[0.9375rem] text-bad">{error}</p>
        : hint ? <p id={`${id}-hint`} className="mt-1 text-[0.9375rem] text-soft">{hint}</p> : null}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "bad" | "good"; children: ReactNode }) {
  const tones = { info: "border-ink", bad: "border-bad text-bad", good: "border-good text-good" };
  return <div role={tone === "bad" ? "alert" : "status"} className={`border-l-4 bg-mist px-4 py-3 ${tones[tone]}`}>{children}</div>;
}
