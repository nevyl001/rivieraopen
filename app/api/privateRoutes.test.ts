/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET as status } from "./retas/[retaId]/archive-status/route";
import { POST as archive } from "./retas/[retaId]/archive-results/route";
import { POST as revalidate } from "./revalidate/route";
import { getRetaArchiveStatus, archiveRetaResults } from "@/lib/retaArchiveService";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/retaArchiveService", () => ({
  getRetaArchiveStatus: jest.fn(), archiveRetaResults: jest.fn(),
}));

const context = { params: Promise.resolve({ retaId: "fixture" }) };
const env = process.env;
beforeEach(() => {
  process.env = { ...env, RETA_ARCHIVE_SECRET: "fixture", REVALIDATE_SECRET: "fixture" };
  jest.clearAllMocks();
});
afterEach(() => { process.env = env; });

it("rechaza peticiones sin autorización sin exponer ni almacenar respuestas", async () => {
  const req = new NextRequest("https://test.invalid/");
  for (const res of [await status(req, context), await archive(req, context), await revalidate(req)]) {
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  }
  expect(getRetaArchiveStatus).not.toHaveBeenCalled();
  expect(archiveRetaResults).not.toHaveBeenCalled();
});

it("mantiene privadas las respuestas de éxito y conflicto", async () => {
  const req = new NextRequest("https://test.invalid/", {
    method: "POST", headers: { authorization: "Bearer fixture", "x-revalidate-secret": "fixture" },
  });
  (getRetaArchiveStatus as jest.Mock).mockResolvedValue({ total: 1, canDeleteMatches: false });
  (archiveRetaResults as jest.Mock).mockResolvedValue({ errors: [], updated: 1 });
  const responses = [await status(req, context), await archive(req, context), await revalidate(req)];
  expect(responses.map(r => r.status)).toEqual([409, 200, 200]);
  for (const res of responses) expect(res.headers.get("cache-control")).toBe("private, no-store");
});
