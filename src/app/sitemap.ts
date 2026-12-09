import type { MetadataRoute } from "next";
import plants from "@/data/plants.json";
import types from "@/data/types.json";
import { GUIDE_SLUGS } from "@/lib/guides";
import { SITE_URL, isLiveType, slugForType } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date("2026-11-28");
  const guidesDate = new Date("2026-12-08");
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/quiz/`,
    `${SITE_URL}/plants/`,
    ...types.filter((type) => isLiveType(type)).map((type) => `${SITE_URL}/result/${slugForType(type.id)}/`),
    ...plants.map((plant) => `${SITE_URL}/plants/${plant.id}/`),
  ];
  const guideUrls = [`${SITE_URL}/guides/`, ...GUIDE_SLUGS.map((slug) => `${SITE_URL}/guides/${slug}/`)];
  return [
    ...urls.map((url) => ({ url, lastModified: now })),
    ...guideUrls.map((url) => ({ url, lastModified: guidesDate })),
  ];
}
