"use client";

import { useActionState, useState } from "react";
import { Field, Notice } from "@/components/field";
import { Submit } from "@/components/submit";
import { saveAddress, saveProfile } from "@/lib/actions/account";
import { divisionNames, divisions } from "@/lib/bd";

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [state, action] = useActionState(saveProfile, {});
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field id="full_name" label="Full name" defaultValue={name} autoComplete="name" error={state.fields?.full_name} />
      <Field id="phone" label="Mobile number" type="tel" defaultValue={phone} autoComplete="tel" error={state.fields?.phone} />
      <div className="flex flex-col items-start gap-3 sm:col-span-2">
        {state.error && <Notice tone="bad">{state.error}</Notice>}
        {state.ok && <Notice tone="good">{state.ok}</Notice>}
        <Submit busy="Saving…">Save details</Submit>
      </div>
    </form>
  );
}

export function AddressForm({ name, phone }: { name: string; phone: string }) {
  const [state, action] = useActionState(saveAddress, {});
  const [f, setF] = useState({ label: "Home", a_name: name, a_phone: phone, division: "", district: "", area: "", address: "" });
  const bind = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })) });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <h3 className="text-xl sm:col-span-2">Add an address</h3>
      <Field id="label" label="Label" maxLength={40} {...bind("label")} error={state.fields?.label} />
      <Field id="a_name" label="Recipient" name="name" autoComplete="name" {...bind("a_name")} error={state.fields?.name} />
      <Field id="a_phone" label="Mobile number" name="phone" type="tel" {...bind("a_phone")} error={state.fields?.phone} />
      <Field id="division" label="Division">
        <select id="division" name="division" className="input" value={f.division} onChange={(e) => setF((x) => ({ ...x, division: e.target.value, district: "" }))}>
          <option value="">Choose</option>{divisionNames.map((d) => <option key={d}>{d}</option>)}
        </select>
      </Field>
      <Field id="district" label="District" error={state.fields?.district}>
        <select id="district" name="district" className="input" disabled={!f.division} {...bind("district")}>
          <option value="">Choose</option>{(divisions[f.division] ?? []).map((d) => <option key={d}>{d}</option>)}
        </select>
      </Field>
      <Field id="area" label="Area or upazila" {...bind("area")} error={state.fields?.area} />
      <Field id="address" label="House, road and landmark" className="sm:col-span-2" {...bind("address")} error={state.fields?.address} />
      <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="is_default" className="size-4 accent-ink" /> Use this address first at checkout</label>
      <div className="flex flex-col items-start gap-3 sm:col-span-2">
        {state.error && <Notice tone="bad">{state.error}</Notice>}
        <Submit busy="Saving…">Save address</Submit>
      </div>
    </form>
  );
}
