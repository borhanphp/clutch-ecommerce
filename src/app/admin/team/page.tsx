import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, PageHead, Search } from "@/components/admin/page-head";
import { setRole } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Team" };

export default async function Page({ searchParams }: PageProps<"/admin/team">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 120) : "";
  const base = (await userClient()).from("profiles").select("id, email, full_name, role").limit(50);
  const { data, error } = q ? await base.ilike("email", `%${q.replace(/[%_\\]/g, "\\$&")}%`) : await base.in("role", ["staff", "admin"]).order("email");
  if (error) throw new Error(error.message);
  return (
    <>
      <PageHead title="Team" note="Staff handle orders, products and stock. Admins also manage settings, discount codes and the team." />
      <Search action="/admin/team" value={q} placeholder="Find an account by email" />
      {!data.length ? <Empty>No account matches. The person needs to sign up in the store first.</Empty> : (
        <div className="card overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Person</th><th scope="col">Role</th></tr></thead>
          <tbody>{data.map((p) => (
            <tr key={`${p.id}-${p.role}`}>
              <td>{p.full_name || p.email}<span className="block text-soft">{p.email}</span></td>
              <td>{p.id === me.id ? "Admin (you)" : (
                <ActionForm action={setRole} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={p.id} />
                  <select name="role" aria-label={`Role for ${p.email}`} defaultValue={p.role} className="input input-sm w-32"><option value="customer">Customer</option><option value="staff">Staff</option><option value="admin">Admin</option></select>
                  <button className="btn btn-line btn-sm">Save</button>
                </ActionForm>
              )}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
