import type { NextRequest } from "next/server";
import { handleDashboardRoutes, getAuthenticatedUser } from "@/features/dashboard/middleware";
import { handleStorefrontRoutes } from "@/features/storefront/middleware";
import { NextResponse } from "next/server";
import { handleThemeRoutes } from "@/features/theme-engine/routing";
import { isDashboardRoute } from "@/features/dashboard/lib/authFlow";

const dashboardPath = "/dashboard";

// Main middleware function that handles all routes
// The sign-in check is a GraphQL call into this same server. Only the dashboard needs it, plus a visitor with a session
// cookie, plus the very first requests (an empty database sends everyone to the setup page). After that, shop visitors skip it.
let shopIsSetUp = false;

export async function proxy(request: NextRequest) {
  const needsAuth = !shopIsSetUp || request.nextUrl.pathname.startsWith(dashboardPath) || (request.headers.get("cookie") ?? "").includes("keystonejs-session");
  const { user, redirectToInit } = needsAuth ? await getAuthenticatedUser(request) : { user: null, redirectToInit: false };
  if (needsAuth && !redirectToInit && !shopIsSetUp) shopIsSetUp = true;

  // If redirectToInit is true (no users exist) and user is on storefront, redirect to dashboard init
  if (redirectToInit && !isDashboardRoute(request.nextUrl.pathname, "init")) {
    return NextResponse.redirect(new URL(`${dashboardPath}/init`, request.url));
  }

  // Let each handler manage its own routes and logic
  const response = await handleDashboardRoutes(request, user, redirectToInit);
  
  // If dashboard handler didn't handle the route, pass to storefront
  if (!response) {
    const theme = await handleThemeRoutes(request);
    if (theme) return theme;
    return handleStorefrontRoutes(request, user);
  }
  
  return response;
}

export const config = {
  matcher: [
    // oauth and .well-known (MCP OAuth screens and discovery) serve themselves.
    "/((?!api/|api$|oauth/|\\.well-known|_next/static|_next/image|favicon.svg|robots.txt|sitemap.xml|images/|assets/|shopnex/|.*\\.(?:png|svg|jpg|jpeg|gif|webp)$).*)",
  ],
};