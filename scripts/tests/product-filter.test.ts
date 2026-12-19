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
