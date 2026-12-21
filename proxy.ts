import { NextResponse, type NextRequest } from "next/server";

// Never forward administrative POST bodies, cookies or query strings.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if ((path === "/admin" || path.startsWith("/admin/")) &&
      (request.method === "GET" || request.method === "HEAD")) {
    return NextResponse.redirect("https://appriviera.rivieraopen.com/admin-login", 307);
  }
  return new NextResponse(null, { status: 410, headers: { "Cache-Control": "no-store" } });
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
