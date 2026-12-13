import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  // The isolated preview never reads or refreshes a real session.
  if (/^\/app(?:\/|$)/.test(request.nextUrl.pathname)) {
    return process.env.NODE_ENV === "development"
      ? NextResponse.next()
      : new NextResponse(null, { status: 404 });
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return NextResponse.next();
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
  matcher: ["/((?!_next/|assets/|icon\\.png|favicon\\.ico|login/?$|signup/?$|$).*)"],
};
