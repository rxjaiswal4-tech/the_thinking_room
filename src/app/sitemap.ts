import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const SUPPORTED_LANGUAGES = ["english", "hindi", "nepali", "urdu"];

async function resolveBaseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  try {
    const reqHeaders = await headers();
    const host =
      reqHeaders.get("x-forwarded-host") || reqHeaders.get("host");
    if (host) {
      const proto =
        reqHeaders.get("x-forwarded-proto") ||
        (host.includes("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Fallback when headers() is unavailable during static analysis
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return "http://localhost:3000";
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = await resolveBaseUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/feed`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/categories`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/share`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  const languageRoutes: MetadataRoute.Sitemap = SUPPORTED_LANGUAGES.map(
    (lang) => ({
      url: `${baseUrl}/categories?language=${encodeURIComponent(lang)}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.75,
    })
  );

  const dynamicRoutes: MetadataRoute.Sitemap = [];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { data: poems } = await supabase
        .from("poems")
        .select("id, category, created_at, updated_at")
        .order("created_at", { ascending: false });

      if (poems && poems.length > 0) {
        const seenCategories = new Set<string>();

        for (const poem of poems) {
          const cat = poem.category?.trim();
          if (cat) {
            const key = cat.toLowerCase();
            if (!seenCategories.has(key)) {
              seenCategories.add(key);
              dynamicRoutes.push({
                url: `${baseUrl}/categories?category=${encodeURIComponent(cat)}`,
                lastModified: poem.updated_at || poem.created_at || now,
                changeFrequency: "weekly",
                priority: 0.8,
              });
            }
          }

          if (poem.id) {
            dynamicRoutes.push({
              url: `${baseUrl}/feed?id=${encodeURIComponent(poem.id)}`,
              lastModified: poem.updated_at || poem.created_at || now,
              changeFrequency: "monthly",
              priority: 0.65,
            });
          }
        }
      }
    } catch (err) {
      console.warn("Sitemap could not fetch dynamic poem routes:", err);
    }
  }

  return [...staticRoutes, ...languageRoutes, ...dynamicRoutes];
}

