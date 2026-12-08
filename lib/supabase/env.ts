/**
 * Lee las variables públicas de Supabase.
 * Se llama dentro de funciones (no a nivel de módulo) para no romper el build si faltan.
 * Acceso estático a process.env.NEXT_PUBLIC_* para que Next las inline en el bundle de cliente.
 */
export function getSupabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !key && "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ].filter(Boolean);
    throw new Error(
      `Faltan variables de entorno de Supabase: ${missing.join(", ")}`,
    );
  }

  return { url, key };
}
