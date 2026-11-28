import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { activeAffiliateOffers, howPlantidoteMakesMoney, type AffiliateOffer } from "../src/lib/affiliate.ts";

function renderMoney(linksLive: boolean, amazon: boolean): string {
  const copy = howPlantidoteMakesMoney(linksLive, amazon);
  return renderToStaticMarkup(
    createElement(
      "p",
      null,
      createElement("strong", null, copy.heading),
      " ",
      copy.beforeLink,
      " ",
      createElement("a", { href: copy.href }, copy.linkLabel),
      copy.afterLink,
    ),
  );
}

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

test("how Plantidote makes money renders all 4 flag combinations", () => {
  const planned =
    "We plan to link to plant shops through affiliate programs. When those links go live, we may earn a commission if you buy through one, at no extra cost to you.";
  const live =
    "Some links to plant shops are affiliate links. If you buy through one, we may earn a commission, at no extra cost to you.";
  const shared =
    "Commissions never decide which plant the quiz matches you with or what we say about a plant.";
  const amazon = "As an Amazon Associate I earn from qualifying purchases.";
  const paragraph = (offer: string, withAmazon: boolean) =>
    `<p><strong>How Plantidote makes money.</strong> Plantidote is free to use. ${offer} ${shared} Read our <a href="/disclosure/">full disclosure</a>.${withAmazon ? ` ${amazon}` : ""}</p>`;

  assert.equal(renderMoney(false, false), paragraph(planned, false));
  assert.equal(renderMoney(true, false), paragraph(live, false));
  assert.equal(renderMoney(false, true), paragraph(planned, true));
  assert.equal(renderMoney(true, true), paragraph(live, true));
});

test("an active direct product url is kept and has no price field", () => {
  const [offer] = activeAffiliateOffers([pending, active]);
  assert.deepEqual(offer, active);
  assert.equal("price" in offer, false);
});
