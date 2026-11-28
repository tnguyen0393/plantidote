import type { MetadataRoute } from "next";
import plants from "@/data/plants.json";
import types from "@/data/types.json";
import { SITE_URL, isLiveType, slugForType } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date("2026-11-28");
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/quiz/`,
    `${SITE_URL}/plants/`,
    `${SITE_URL}/about/`,
    `${SITE_URL}/contact/`,
    `${SITE_URL}/privacy/`,
    `${SITE_URL}/disclosure/`,
    ...types.filter((type) => isLiveType(type)).map((type) => `${SITE_URL}/result/${slugForType(type.id)}/`),
    ...plants.map((plant) => `${SITE_URL}/plants/${plant.id}/`),
  ];
  return urls.map((url) => ({ url, lastModified: now }));
}
