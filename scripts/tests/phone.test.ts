// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, formatPhone } from "../../src/lib/phone.ts";

test("Indonesian formats normalise to +62", () => {
  for (const v of ["0812 3456 7890", "812-3456-7890", "6281234567890", "+62 812 3456 7890", "(0812) 3456.7890", "+62 0812 3456 7890", "0062 812 3456 7890"]) {
    assert.equal(normalizePhone(v), "+6281234567890", v);
  }
});
test("invalid numbers return null", () => {
  for (const v of ["", "123", "0212345678", "08123", "abc", "0812345678901234"]) assert.equal(normalizePhone(v), null, v);
});
test("foreign numbers with + are kept", () => {
  assert.equal(normalizePhone("+852 9123 4567"), "+85291234567");
  assert.equal(normalizePhone("+65 8123 4567"), "+6581234567");
});
test("format", () => assert.equal(formatPhone("+6281234567890"), "+62 812-3456-7890"));
