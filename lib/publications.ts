import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { v2 as cloudinary } from "cloudinary";
import { originals, catalogSchema } from "./nationalCatalog";

const asset = "rivieraopen/nacional/catalogo-v1.json";
export function media() {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env;
  if (!cloud_name || !api_key || !api_secret)
    throw new Error("Almacenamiento no configurado");
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary;
}

// Use the current version for editing. A storage failure must never overwrite the catalog.
export async function readCatalog() {
  const cloud = media();
  let url: string;
  try {
    const file = await cloud.api.resource(asset, {
      resource_type: "raw",
      type: "upload",
      timeout: 5000,
    });
    url = file.secure_url;
  } catch (err) {
    if ((err as { error?: { http_code?: number } })?.error?.http_code === 404)
      return originals;
    throw err;
  }
  if (new URL(url).origin !== "https://res.cloudinary.com")
    throw new Error("Origen inválido");
  const result = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!result.ok) throw new Error("Catálogo no disponible");
  return catalogSchema.parse(await result.json());
}
export const catalogAsset = asset;
const current = unstable_cache(readCatalog, ["national-site-catalog-v1"], {
  revalidate: 300,
  tags: ["national-site-catalog"],
});
export const getPublications = cache(async () => {
  if (!process.env.NATIONAL_CATALOG_HASH) return originals;
  try {
    return await current();
  } catch {
    return originals;
  }
});
