import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";

/** Refresca las cookies de sesión de Supabase en cada request. No redirige ni protege rutas. */
export async function updateSession(
  request: NextRequest,
): Promise<NextResponse> {
  let response = NextResponse.next({ request });

  let env: { url: string; key: string };
  try {
    env = getSupabaseEnv();
  } catch (error) {
    // Sin env vars el sitio debe seguir funcionando: se omite el refresco.
    console.error("[supabase/proxy]", error);
    return response;
  }

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // No poner código entre createServerClient y getClaims(): puede cerrar sesiones al azar.
  await supabase.auth.getClaims();

  return response;
}
