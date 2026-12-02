import type { Metadata } from "next";

export const metadata: Metadata = { title: "Size guide" };

const tables = [
  { title: "Tops", note: "Measured on the body, in inches.", head: ["Size", "Chest", "Waist"], rows: [["XS", "32–34", "24–26"], ["S", "34–36", "27–29"], ["M", "38–40", "30–32"], ["L", "42–44", "33–35"], ["XL", "46–48", "36–39"], ["XXL", "50–52", "40–43"]] },
  { title: "Trousers", note: "The size is your waist in inches.", head: ["Size", "Waist", "Hip"], rows: [["26", "26", "36"], ["28", "28", "38"], ["30", "30", "40"], ["32", "32", "42"], ["34", "34", "44"], ["36", "36", "46"]] },
];

export default function SizesPage() {
  return (
    <div className="wrap max-w-3xl pt-12 pb-24">
      <h1 className="display mb-8 text-4xl sm:text-5xl">Size guide</h1>
      <div className="flex flex-col gap-12">
        {tables.map((t) => (
          <section key={t.title}>
            <h2 className="display text-2xl">{t.title}</h2>
            <p className="mb-3 text-soft">{t.note}</p>
            <div className="overflow-x-auto"><table className="table">
              <thead><tr>{t.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>{t.rows.map((r) => <tr key={r[0]}><th scope="row" className="text-ink!">{r[0]}</th>{r.slice(1).map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
            </table></div>
          </section>
        ))}
        <p className="text-lg">Between sizes? Each product page says how it fits and whether to size up or down.</p>
      </div>
    </div>
  );
}
