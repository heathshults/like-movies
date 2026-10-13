import { NextResponse, type NextRequest } from "next/server";
import { buildSigninUrl } from "@/app/lib/auth/return-to";
import { checkAccess } from "@/app/lib/auth/policy";
import { getRequestUser, publicOrigin } from "@/app/lib/auth/http";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const access = checkAccess(
    pathname,
    request.method,
    await getRequestUser(request),
  );
  if (access === "allow") return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        error: access === "forbidden" ? "Forbidden" : "Authentication required",
      },
      { status: access === "forbidden" ? 403 : 401 },
    );
  }
  if (access === "forbidden") {
    return new NextResponse("Forbidden", { status: 403 });
  }
  // Next requires an absolute URL; build it from the host the browser used (it may be behind nginx).
  const response = NextResponse.redirect(
    new URL(buildSigninUrl(pathname + search), publicOrigin(request)),
    307,
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Skip Next internals and static files; everything else goes through the access policy.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|img/|video/|.*\\.(?:svg|png|jpe?g|gif|webp|ico|css|js|map|txt|woff2?)$).*)",
  ],
};
