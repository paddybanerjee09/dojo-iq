import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.next();

  // Browsers can upgrade Supabase's fallback URL to HTTPS before it reaches
  // our local HTTP redirect. Keep the verifier cookie on the same origin.
  if (process.env.NODE_ENV === "development" && request.method === "GET" &&
    request.nextUrl.pathname === "/" && request.nextUrl.hostname === "localhost") {
    const code = request.nextUrl.searchParams.get("code");
    if (code) {
      const callback = request.nextUrl.clone();
      callback.pathname = "/auth/callback";
      callback.search = "";
      callback.searchParams.set("code", code);
      return NextResponse.redirect(callback, {
        headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      });
    }
  }

  const { url, key } = getSupabaseConfig();
  const response = new NextResponse();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates, headers) {
        // Pass refreshed cookies to both the current render and the browser.
        for (const { name, value } of updates) {
          request.cookies.set(name, value);
        }
        for (const { name, value, options } of updates) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, value);
        }
      },
    },
  });

  await supabase.auth.getClaims();
  // Accumulate all writes. Supabase sends cache headers only on the first one.
  return NextResponse.next({ request, headers: response.headers });
}

export const config = {
  matcher: ["/", "/login", "/signup", "/onboarding", "/app/:path*"],
};
