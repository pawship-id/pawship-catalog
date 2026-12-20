// Bug fix LL-001: exclusions stored as names must hide products for that country.
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterProductsByCountry } from "../../src/lib/helpers/product-filter.ts";

const p = (id: string, country: string[] | null, enabled = true) => ({ _id: id, exclusive: { enabled, country } }) as any;
const products = [p("a", ["Singapora", "Hongkong"]), p("b", ["SG"]), p("c", null), p("d", ["HK"], false), p("e", [])];

test("old names and new codes both exclude", () => {
  assert.deepEqual(filterProductsByCountry(products, "SG").map((x) => x._id), ["c", "d", "e"]);
  assert.deepEqual(filterProductsByCountry(products, "HK").map((x) => x._id), ["b", "c", "d", "e"]);
  assert.deepEqual(filterProductsByCountry(products, "ID").map((x) => x._id), ["a", "b", "c", "d", "e"]);
});

import { formatLeadTime, normalizeVariantAttrs, hasPriceIn } from "../../src/lib/helpers/product";

test("lead time: keeps the admin's unit, no doubled 'weeks'", () => {
  assert.equal(formatLeadTime("7 - 10 Days"), "7–10 days");
  assert.equal(formatLeadTime("7 - 10 Working Days weeks"), "7–10 working days");
  assert.equal(formatLeadTime("2-3"), "2–3 weeks");
  assert.equal(formatLeadTime("  "), null);
  assert.equal(formatLeadTime(undefined), null);
});

test("variant attrs are read from names when missing", () => {
  const sizes = normalizeVariantAttrs([{ name: "XS", attrs: {} }, { name: "S", attrs: {} }]);
  assert.deepEqual(sizes.map((v) => v.attrs), [{ Size: "XS" }, { Size: "S" }]);

  const typed = normalizeVariantAttrs([{ name: "Boy-XS", attrs: {} }, { name: "Girl-3L", attrs: {} }, { name: "CustomHat", attrs: {} }]);
  assert.deepEqual(typed.map((v) => v.attrs), [{ Type: "Boy", Size: "XS" }, { Type: "Girl", Size: "3L" }, { Type: "CustomHat" }]);

  const options = normalizeVariantAttrs([{ name: "Red", attrs: {} }, { name: "Blue", attrs: {} }]);
  assert.deepEqual(options.map((v) => v.attrs), [{ Option: "Red" }, { Option: "Blue" }]);

  const kept = [{ name: "Girl-XS", attrs: { Type: "Girl", Size: "XS" } }];
  assert.equal(normalizeVariantAttrs(kept), kept);
});

test("a product without a price in the currency is not sellable there", () => {
  const p = { productVariantsData: [{ price: { HKD: 150 } }] };
  assert.equal(hasPriceIn(p, "IDR"), false);
  assert.equal(hasPriceIn(p, "HKD"), true);
  assert.equal(hasPriceIn({ productVariantsData: [{ price: { IDR: 0 } }] }, "IDR"), false);
});
