import Link from "next/link";

export function PageHead({ title, note, children }: { title: string; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div><h1 className="display text-3xl">{title}</h1>{note && <p className="mt-1 text-soft">{note}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Tabs({ items }: { items: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label="Views" className="mb-4 flex gap-x-5 overflow-x-auto border-b border-line">
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined} className={`-mb-px border-b-3 py-2 whitespace-nowrap ${t.on ? "border-ink font-semibold" : "border-transparent text-soft hover:text-ink"}`}>{t.label}</Link>
      ))}
    </nav>
  );
}

export function Search({ action, value, placeholder, keep }: { action: string; value: string; placeholder: string; keep?: Record<string, string> }) {
  return (
    <form action={action} role="search" className="mb-4 flex max-w-md gap-2">
      {Object.entries(keep ?? {}).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <input key={value} name="q" type="search" aria-label={placeholder} placeholder={placeholder} defaultValue={value} className="input input-sm" />
      <button className="btn btn-line btn-sm">Search</button>
    </form>
  );
}

export function Pager({ page, total, size, href }: { page: number; total: number; size: number; href: (p: number) => string }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-[0.9375rem]">
      {page > 1 && <Link className="link" href={href(page - 1)}>Previous</Link>}
      <span className="text-soft">Page {page} of {pages}</span>
      {page < pages && <Link className="link" href={href(page + 1)}>Next</Link>}
    </nav>
  );
}
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="card px-5 py-8 text-soft">{children}</p>;
