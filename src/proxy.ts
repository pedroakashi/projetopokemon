// Filtro otimista: sem sessão válida, /admin vai para /login. A verificação
// de verdade (no banco) acontece em requireAdmin(), em cada página e ação.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { READ_ONLY } from "@/lib/site";

export async function proxy(req: NextRequest) {
  // Site publicado: só o catálogo. A área privada fica no seu computador.
  if (READ_ONLY) return NextResponse.redirect(new URL("/", req.nextUrl));

  const userId = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin") && !userId) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  if (pathname === "/login" && userId) {
    return NextResponse.redirect(new URL("/admin", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
