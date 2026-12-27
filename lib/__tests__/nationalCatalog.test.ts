/** @jest-environment node */
jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("react", () => ({
  ...jest.requireActual("react"),
  cache: (fn: unknown) => fn,
}));
jest.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
  updateTag: jest.fn(),
}));
jest.mock("cloudinary", () => ({
  v2: {
    config: jest.fn(),
    api: { resource: jest.fn() },
    uploader: { upload: jest.fn() },
  },
}));
import { getPublications } from "../publications";
import { tournaments } from "../data/mock/tournaments";
import { sponsors } from "../data/mock/sponsors";

it("conserva las fichas nacionales completas sin consultar Retas New", async () => {
  const catalog = await getPublications();
  expect(catalog).toEqual({ tournaments, sponsors });
  expect(catalog.tournaments.map((item) => item.club)).toEqual([
    "Hack Padel",
    "Padelito Warehouse",
  ]);
  expect(catalog.sponsors.map((item) => item.name)).toEqual([
    "Belicona",
    "Seltz",
  ]);
});
import { createHash } from "node:crypto";
import { v2 } from "cloudinary";
import { manage } from "../../app/admin/actions";
import { catalogSchema } from "../nationalCatalog";
it("exige clave y revisión vigente, valida los enlaces y no sobreescribe al fallar el almacén", async () => {
  const key = "z".repeat(43);
  Object.assign(process.env, {
    NATIONAL_CATALOG_HASH: createHash("sha256").update(key).digest("hex"),
    CLOUDINARY_API_KEY: "mock",
    CLOUDINARY_API_SECRET: "mock",
    CLOUDINARY_CLOUD_NAME: "mock",
  });
  expect((await manage("x".repeat(43))).error).toBeDefined();
  expect(v2.api.resource).not.toHaveBeenCalled();
  const resource = v2.api.resource as jest.Mock;
  resource.mockRejectedValue({ error: { http_code: 404 } });
  const { revision, catalog } = await manage(key);
  expect(catalog).toEqual({ tournaments, sponsors });
  expect(
    catalogSchema.safeParse({
      tournaments,
      sponsors: [{ ...sponsors[0], website: "javascript:void(0)" }],
    }).success,
  ).toBe(false);
  const form = new FormData();
  form.set("catalog", JSON.stringify(catalog));
  expect((await manage(key, form)).error).toBeDefined();
  form.set("revision", revision!);
  resource.mockRejectedValueOnce({ error: { http_code: 503 } });
  expect((await manage(key, form)).error).toBeDefined();
  expect(v2.uploader.upload).not.toHaveBeenCalled();
  expect((await manage(key, form)).catalog).toEqual(catalog);
  expect(v2.uploader.upload).toHaveBeenCalledTimes(1);
});
