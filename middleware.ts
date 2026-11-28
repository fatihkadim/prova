import { NextResponse, type NextRequest } from "next/server";
import { ROLE_COOKIE } from "@/lib/role";

// Rol seçilmemişse ana sayfa yerine giriş ekranı açılır. Diğer sayfalar doğrudan açılabilir.
export function middleware(req: NextRequest) {
  const role = req.cookies.get(ROLE_COOKIE)?.value;
  if (role !== "ogrenci" && role !== "egitmen") {
    return NextResponse.redirect(new URL("/giris", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/"] };
