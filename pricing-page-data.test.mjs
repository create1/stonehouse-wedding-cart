import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { PRICING_PAGE, venueRateForISO } from "./src/js/pricing-page-data.js";

const html = fs.readFileSync(new URL("./pricing.html", import.meta.url), "utf8");

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function htmlPattern(text) {
  return escapeRegExp(text).replace(/&/g, "(?:&|&amp;)").replace(/·/g, "(?:·|&middot;)");
}

test("every catering, beverage, floral, and add-on price on the pricing page is in the builder catalog", () => {
  for (const protein of PRICING_PAGE.catering.proteins) {
    assert.match(html, new RegExp(`${htmlPattern(protein.name)}[\\s\\S]{0,180}\\$${protein.pricePerPerson}`));
    assert.match(html, new RegExp(htmlPattern(protein.description)));
  }
  for (const style of PRICING_PAGE.catering.serviceStyles) {
    assert.match(html, new RegExp(htmlPattern(style.name)));
    assert.match(html, new RegExp(htmlPattern(style.description)));
  }
  assert.match(html, /\$6\/person/);
  assert.match(html, /\$5\/person/);
  assert.match(html, /Dessert Course[\s\S]{0,220}\$10\/person/);
  assert.match(html, /\$1,000 flat/);
  for (const pkg of PRICING_PAGE.beverages.packages) {
    assert.match(html, new RegExp(`${htmlPattern(pkg.name)}[\\s\\S]{0,120}\\$${pkg.pricePerPerson}`));
    for (const item of pkg.includes) assert.match(html, new RegExp(htmlPattern(item)));
  }
  for (const pkg of PRICING_PAGE.florals.packages) {
    assert.match(html, new RegExp(`${htmlPattern(pkg.name)}[\\s\\S]{0,80}\\$${pkg.price.toLocaleString("en-US")}`));
    for (const item of pkg.includes) assert.match(html, new RegExp(htmlPattern(item)));
  }
  for (const service of PRICING_PAGE.addOns.services) {
    assert.match(html, new RegExp(`${htmlPattern(service.name)}[\\s\\S]{0,180}\\$${service.price.toLocaleString("en-US")}`));
    for (const item of service.includes) assert.match(html, new RegExp(htmlPattern(item)));
  }
  assert.match(html, /8\.875%/);
  assert.match(html, /25%/);
});

test("builder venue rates follow the wedding pricing pamphlet", () => {
  assert.equal(venueRateForISO("2027-02-01"), 6500); // Monday
  assert.equal(venueRateForISO("2027-02-04"), 6500); // Thursday
  assert.equal(venueRateForISO("2027-02-05"), 8500); // Friday
  assert.equal(venueRateForISO("2027-02-06"), 10000); // Saturday
  assert.equal(venueRateForISO("2027-02-07"), 8500); // Sunday
  const builder = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(builder, /\$8,500/);
  assert.match(builder, /\$10,000/);
});
