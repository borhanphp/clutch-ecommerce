import { Overview, type Stats } from "@/components/admin/overview";
import { PageHead } from "@/components/admin/page-head";
import { requireStaff } from "@/lib/auth";
import { dayLabel } from "@/lib/format";
import { userClient } from "@/lib/supabase/server";
import Link from "next/link";

export default async function Page({ searchParams }: PageProps<"/admin">) {
  await requireStaff();
  const asked = Number((await searchParams).days);
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  const { data, error } = await (await userClient()).rpc("dashboard_stats", { p_days: days });
  if (error) throw new Error(error.message);
  const stats = data as Stats;
  return (
    <>
      <PageHead title="Overview" note={`${dayLabel(stats.from)} to ${dayLabel(stats.to)}`} />
      <nav aria-label="Period" className="mb-6 flex gap-2">
        {[7, 30, 90].map((n) => <Link key={n} href={`/admin?days=${n}`} aria-current={n === days ? "page" : undefined} className={`btn btn-sm ${n === days ? "" : "btn-line"}`}>Last {n} days</Link>)}
      </nav>
      <Overview stats={stats} days={days} />
    </>
  );
}
