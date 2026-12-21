/** @jest-environment node */
import { NextRequest } from "next/server";
import { existsSync } from "node:fs";
import { proxy } from "../../proxy";

it("keeps independent login and write handlers out of the app", () => {
  for (const dir of ["app/admin","app/api/admin","app/(auth)/admin"]) {
    expect(existsSync(dir)).toBe(false);
  }
});

it.each(["/admin", "/admin/login?from=old", "/admin/dashboard"])("opens Retas New directly from %s", path => {
  const response = proxy(new NextRequest("https://www.rivieraopen.com" + path));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("https://appriviera.rivieraopen.com/admin-login");
  expect(response.headers.has("set-cookie")).toBe(false);
});

it.each(["GET","POST","PUT","PATCH","DELETE"])("retires admin API for %s", method => {
  const response = proxy(new NextRequest("https://www.rivieraopen.com/api/admin/auth/login",{method}));
  expect(response.status).toBe(410);
  expect(response.headers.has("location")).toBe(false);
});
