import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// Public pages only. No lastModified: Cache Components doesn't allow `new Date()` while prerendering.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/numbers`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/boosting`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/accounts`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/docs`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
