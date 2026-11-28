import assert from "node:assert/strict";
import test from "node:test";
import { activeAffiliateOffers, type AffiliateOffer } from "../src/lib/affiliate.ts";

const pending: AffiliateOffer = {
  href: "https://shop.example/plant",
  label: "Snake plant at Example Nursery",
  program: "Awin",
  status: "pending_approval",
};

const active: AffiliateOffer = {
  href: "https://shop.example/snake-plant",
  label: "Snake plant at Example Nursery",
  program: "Awin",
  status: "active",
};

test("no offers means nothing to render", () => {
  assert.deepEqual(activeAffiliateOffers([]), []);
});

test("pending, relative, and cloaked urls are not rendered", () => {
  const dropped: AffiliateOffer[] = [
    pending,
    { ...active, href: "/go/snake-plant" },
    { ...active, href: "/out/snake-plant" },
    { ...active, href: "/redirect/snake-plant" },
    { ...active, href: "https://plantidote.pages.dev/go/snake-plant" },
    { ...active, href: "not a url" },
  ];
  assert.deepEqual(activeAffiliateOffers(dropped), []);
});

test("an active direct product url is kept and has no price field", () => {
  const [offer] = activeAffiliateOffers([pending, active]);
  assert.deepEqual(offer, active);
  assert.equal("price" in offer, false);
});
