"use server";
import { createHash, timingSafeEqual } from "node:crypto";
import { updateTag } from "next/cache";
import { catalogAsset, media, readCatalog } from "@/lib/publications";
import { catalogSchema } from "@/lib/nationalCatalog";

function allowed(key: string) {
  const hash = process.env.NATIONAL_CATALOG_HASH;
  if (
    !hash ||
    !/^[a-f0-9]{64}$/.test(hash) ||
    typeof key !== "string" ||
    key.length !== 43
  )
    return false;
  return timingSafeEqual(
    createHash("sha256").update(key).digest(),
    Buffer.from(hash, "hex"),
  );
}

export async function manage(key: string, form?: FormData) {
  if (!allowed(key)) return { error: "Acceso denegado." };
  try {
    const current = await readCatalog();
    const revision = (value: unknown) =>
      createHash("sha256").update(JSON.stringify(value)).digest("hex");
    if (!form) return { catalog: current, revision: revision(current) };
    if (form.get("revision") !== revision(current))
      return { error: "El catálogo cambió. Vuelve a entrar antes de editar." };
    const parsed = catalogSchema.safeParse(
      JSON.parse(String(form.get("catalog"))),
    );
    if (!parsed.success)
      return { error: "Revisa los datos, las categorías y los enlaces HTTPS." };
    const next = parsed.data;
    const file = form.get("image");
    if (file instanceof File && file.size) {
      if (
        file.size > 800000 ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type)
      )
        return { error: "Usa PNG, JPG o WebP de hasta 800 KB." };
      const upload = await media().uploader.upload(
        "data:" +
          file.type +
          ";base64," +
          Buffer.from(await file.arrayBuffer()).toString("base64"),
        {
          folder: "rivieraopen/nacional/imagenes",
          resource_type: "image",
          allowed_formats: ["jpg", "png", "webp"],
          transformation: [{ width: 2000, height: 2000, crop: "limit" }],
        },
      );
      const target = form.get("id");
      if (form.get("kind") === "sponsors") {
        const item = next.sponsors.find((s) => s.id === target);
        if (!item) throw new Error();
        item.logo = upload.secure_url;
      } else {
        const item = next.tournaments.find((t) => t.id === target);
        if (!item) throw new Error();
        item.photos = [upload.secure_url];
      }
    }
    const data = catalogSchema.parse(next);
    await media().uploader.upload(
      "data:application/json;base64," +
        Buffer.from(JSON.stringify(data)).toString("base64"),
      {
        resource_type: "raw",
        public_id: catalogAsset,
        overwrite: true,
        invalidate: true,
      },
    );
    updateTag("national-site-catalog");
    return { catalog: data, revision: revision(data) };
  } catch {
    return {
      error:
        "No se pudo confirmar el catálogo. Vuelve a entrar para comprobarlo.",
    };
  }
}
