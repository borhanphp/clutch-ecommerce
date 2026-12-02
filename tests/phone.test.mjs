import { test } from "node:test";
import assert from "node:assert/strict";
import { divisions, normalizePhone } from "../src/lib/bd.ts";

test("phone numbers are accepted however people type them", () => {
  for (const s of ["01712345678", "+8801712345678", "8801712345678", "01712 345-678", "০১৭১২৩৪৫৬৭৮", "+৮৮০ ১৭১২ ৩৪৫৬৭৮"])
    assert.equal(normalizePhone(s), "01712345678", s);
  for (const s of ["", "1712345678", "01212345678", "0171234567", "017123456789", "+1 415 555 0100", "abc"])
    assert.equal(normalizePhone(s), null, s);
});

test("all 8 divisions and 64 districts, none repeated", () => {
  const all = Object.values(divisions).flat();
  assert.equal(Object.keys(divisions).length, 8);
  assert.equal(all.length, 64);
  assert.equal(new Set(all).size, 64);
});
