// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { countryForTimeZone, decodeRegion, encodeRegion, regionForCountry, toCountryCode } from "../../src/lib/region.ts";

test("country names and codes → ISO", () => {
  assert.equal(toCountryCode("Singapora"), "SG"); // old admin spelling
  assert.equal(toCountryCode("Hongkong"), "HK");
  assert.equal(toCountryCode("Hong Kong"), "HK"); // old geolocation name
  assert.equal(toCountryCode("hk"), "HK");
  assert.equal(toCountryCode("Narnia"), "");
});

test("region per country", () => {
  assert.deepEqual(regionForCountry("ID"), { country: "ID", market: "ID", currency: "IDR", source: "h" });
  assert.deepEqual(regionForCountry("HK", "b"), { country: "HK", market: "INTL", currency: "HKD", source: "b" });
  assert.deepEqual(regionForCountry("SG"), { country: "SG", market: "INTL", currency: "SGD", source: "h" });
  assert.deepEqual(regionForCountry("FR"), { country: "FR", market: "INTL", currency: "USD", source: "h" });
  // no country at all → a guess the browser must correct
  assert.deepEqual(regionForCountry(null), { country: "US", market: "INTL", currency: "USD", source: "f" });
});

test("cookie round trip and garbage", () => {
  const r = regionForCountry("HK");
  assert.deepEqual(decodeRegion(encodeRegion(r)), r);
  assert.equal(decodeRegion("garbage"), null);
  assert.equal(decodeRegion("ID.XX.IDR"), null);
  assert.equal(decodeRegion("ID.ID.EUR"), null);
  // cookies from before `source` existed are treated as a guess
  assert.equal(decodeRegion("US.INTL.USD")?.source, "f");
  assert.equal(decodeRegion("ID.ID.IDR.m")?.source, "m");
});

test("browser time zone → country", () => {
  for (const tz of ["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "Asia/Pontianak"]) assert.equal(countryForTimeZone(tz), "ID", tz);
  assert.equal(countryForTimeZone("Asia/Hong_Kong"), "HK");
  assert.equal(countryForTimeZone("Asia/Singapore"), "SG");
  assert.equal(countryForTimeZone("Australia/Sydney"), "AU");
  assert.equal(countryForTimeZone("America/New_York"), "US");
  assert.equal(countryForTimeZone("Europe/Paris"), "");
  assert.equal(countryForTimeZone(undefined), "");
});
