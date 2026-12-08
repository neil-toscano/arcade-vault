import { connection } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

type HealthResponse =
  { ok: true; supabase: "up" } | { ok: false; supabase: "down"; error: string };

export async function GET() {
  // Fuerza ejecución en cada request (Cache Components).
  await connection();

  try {
    const { url, key } = getSupabaseEnv();
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Supabase respondió ${res.status}`);

    return Response.json({ ok: true, supabase: "up" } satisfies HealthResponse);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error desconocido";
    console.error("[api/health]", message);
    return Response.json(
      { ok: false, supabase: "down", error: message } satisfies HealthResponse,
      { status: 503 },
    );
  }
}
