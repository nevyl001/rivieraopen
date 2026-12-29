import { NextResponse, type NextRequest } from "next/server";
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin") {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    return response;
  }
  return new NextResponse(null, {
    status: 410,
    headers: { "Cache-Control": "no-store" },
  });
}
export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
