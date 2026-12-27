/** @jest-environment node */
import { NextRequest } from "next/server";
import { proxy } from "../../proxy";

it.each(["GET", "POST", "PUT", "PATCH", "DELETE"])(
  "retires admin API for %s",
  (method) => {
    const response = proxy(
      new NextRequest("https://www.rivieraopen.com/api/admin/auth/login", {
        method,
      }),
    );
    expect(response.status).toBe(410);
    expect(response.headers.has("location")).toBe(false);
  },
);
it("keeps management local and blocks legacy routes", () => {
  for (const path of ["/admin", "/admin/login", "/admin/dashboard"]) {
    const response = proxy(
      new NextRequest("https://www.rivieraopen.com" + path),
    );
    expect(response.headers.has("location")).toBe(false);
    expect(response.status).toBe(path === "/admin" ? 200 : 410);
  }
});
