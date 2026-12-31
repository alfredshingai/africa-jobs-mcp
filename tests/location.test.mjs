import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLocations, eligibility } from "../lib/location.mjs";
import { countryOf, regionOf, norm } from "../lib/geo/gazetteer.mjs";

const scope = (s, hq) => parseLocations([s], { hq });

test("norm strips diacritics, folds hyphens and lower-cases", () => {
  assert.equal(norm("Côte d'Ivoire"), "cote d'ivoire");
  assert.equal(norm("Port-Gentil"), "port gentil");
  assert.equal(norm("São  Tomé"), "sao tome");
});

test("countryOf accepts codes and names in four languages", () => {
  assert.equal(countryOf("NG"), "NG");
  assert.equal(countryOf("nigéria"), "NG");
  assert.equal(countryOf("Côte d'Ivoire"), "CI");
  assert.equal(countryOf("Ivory Coast"), "CI");
  assert.equal(countryOf("Afrique du Sud"), "ZA");
  assert.equal(countryOf("مصر"), "EG");
  assert.equal(countryOf("Narnia"), null);
  assert.equal(regionOf("West Africa"), "west");
  assert.equal(regionOf("southern"), "south");
});

test("explicit country with city and state resolves with high confidence", () => {
  const p = scope("Lagos, Nigeria");
  assert.equal(p.scope, "africa");
  assert.equal(p.country, "NG");
  assert.equal(p.confidence, "high");
  assert.equal(p.locations[0].city, "Lagos");
  assert.equal(p.region, "west");
  const e = scope("Edo, Nigeria");
  assert.equal(e.country, "NG");
  assert.equal(e.locations[0].division, "Edo");
});

test("bare states and cities resolve to their country", () => {
  assert.equal(scope("Ondo State").country, "NG");
  assert.equal(scope("Delta").country, "NG");
  assert.equal(scope("Ikoyi").country, "NG");
  assert.equal(scope("Cairo Office").country, "EG");
  assert.equal(scope("Kigali").country, "RW");
  assert.equal(scope("Kinshasa").country, "CD");
  assert.equal(scope("Port-Gentil").country, "GA");
  assert.equal(scope("Xai-Xai").country, "MZ");
  assert.equal(scope("Smart Village, 6th of October").country, "EG");
});

test("workplace words are read and removed", () => {
  const r = scope("Remote, Nigeria");
  assert.equal(r.workplace, "remote");
  assert.equal(r.remote_scope, "country");
  assert.equal(r.country, "NG");
  assert.equal(scope("Hybrid - Lagos").workplace, "hybrid");
  assert.equal(scope("Cape Town, ZA").workplace, null);
});

test("scope values", () => {
  assert.equal(scope("Remote, US").scope, "international");
  assert.equal(scope("Worldwide").scope, "remote_worldwide");
  assert.equal(scope("Remote").scope, "remote_worldwide");
  assert.equal(scope("EMEA").scope, "emea");
  assert.equal(scope("Various").scope, "unresolved");
  assert.equal(scope("Hybrid").scope, "unresolved");
  assert.equal(scope("Europe").scope, "international");
  assert.equal(scope("London, United Kingdom").scope, "international");
  assert.equal(scope("Washington, DC").scope, "international");
  assert.equal(scope("Remote - Africa").scope, "africa");
  assert.equal(scope("Anywhere in West Africa").region, "west");
  assert.equal(scope("Africa; China; Egypt").country, "EG");
  assert.equal(scope("Lagos / London").country, "NG");
  assert.equal(scope("Cape Town & Johannesburg").country, "ZA");
});

test("a foreign country vetoes a shared city name", () => {
  assert.equal(scope("Sofia, Bulgaria").scope, "international");
  assert.equal(scope("Sofia").scope, "unresolved");
  assert.equal(scope("Santos, Isle of Man").scope, "international");
});

test("multi-country postings list every country", () => {
  const p = scope("Nigeria / Ghana / Kenya");
  assert.equal(p.scope, "africa");
  assert.deepEqual(new Set(p.countries), new Set(["NG", "GH", "KE"]));
});

test("structured locations from adapters win and read ISO codes", () => {
  const p = parseLocations([], { structured: [{ countryCode: "ng", city: "Ikoyi", region: "Lagos", remote: true }] });
  assert.equal(p.country, "NG");
  assert.equal(p.workplace, "remote");
  assert.equal(p.locations[0].city, "Ikoyi");
  assert.equal(parseLocations([], { structured: [{ countryCode: "IN", city: "Bengaluru" }] }).scope, "international");
  const q = parseLocations(["Some unparseable place"], { structured: [{ country: "South Africa", city: "Century City" }] });
  assert.equal(q.country, "ZA");
  assert.equal(q.scope, "africa");
});

test("eligibility depends on employer type", () => {
  assert.equal(eligibility(scope("Lagos"), { type: "tech_company" }).eligible, true);
  assert.equal(eligibility(scope("Remote"), { type: "tech_company" }).reason, "remote-worldwide");
  assert.equal(eligibility(scope("Remote"), { type: "global" }).eligible, false);
  assert.equal(eligibility(scope("Remote"), { type: "enterprise" }).eligible, false);
  assert.equal(eligibility(scope("Nairobi"), { type: "global" }).eligible, true);
  assert.equal(eligibility(scope("London"), { type: "tech_company" }).eligible, false);
  assert.equal(eligibility(scope("Various"), { type: "tech_company" }).reason, "unresolved-location");
});
