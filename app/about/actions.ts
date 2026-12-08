"use server";

import { Resend } from "resend";

export type ContactInput = { name: string; email: string; msg: string };

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "error"; message: string; values: ContactInput };

const LIMITS = { name: 60, email: 120, msg: 2000 } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_ERROR = "NO SE PUDO TRANSMITIR EL MENSAJE. INTÉNTALO DE NUEVO.";

/** Error genérico; en desarrollo añade el detalle real para depurar. */
function fail(values: ContactInput, detail: string): ContactState {
  console.error("[contact]", detail);
  const message =
    process.env.NODE_ENV === "development" ? `${GENERIC_ERROR} DETALLE: ${detail}` : GENERIC_ERROR;
  return { status: "error", message, values };
}

function field(formData: FormData, key: keyof ContactInput): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function validate({ name, email, msg }: ContactInput): string | null {
  if (!name || !email || !msg) return "TODOS LOS CAMPOS SON OBLIGATORIOS.";
  if (name.length > LIMITS.name) return `EL NOMBRE ADMITE COMO MÁXIMO ${LIMITS.name} CARACTERES.`;
  if (email.length > LIMITS.email || !EMAIL_RE.test(email)) return "CORREO ELECTRÓNICO NO VÁLIDO.";
  if (msg.length > LIMITS.msg) return `EL MENSAJE ADMITE COMO MÁXIMO ${LIMITS.msg} CARACTERES.`;
  return null;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values: ContactInput = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    msg: field(formData, "msg"),
  };

  const invalid = validate(values);
  if (invalid) return { status: "error", message: invalid, values };

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !from || !to) {
    const missing = [!apiKey && "RESEND_API_KEY", !from && "CONTACT_FROM_EMAIL", !to && "CONTACT_TO_EMAIL"]
      .filter(Boolean)
      .join(", ");
    return fail(values, `Faltan variables de entorno: ${missing}`);
  }

  const { name, email, msg } = values;
  const html =
    `<p><strong>Nombre:</strong> ${escapeHtml(name)}</p>` +
    `<p><strong>Correo:</strong> ${escapeHtml(email)}</p>` +
    `<p><strong>Mensaje:</strong><br>${escapeHtml(msg).replace(/\r?\n/g, "<br>")}</p>`;
  const text = `Nombre: ${name}\nCorreo: ${email}\n\nMensaje:\n${msg}`;

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `[Arcade Vault] Nuevo mensaje de ${name}`,
      html,
      text,
    });
    if (error) return fail(values, `Resend: ${JSON.stringify(error)}`);
  } catch (err) {
    return fail(values, `Fallo al llamar a Resend: ${err instanceof Error ? err.message : String(err)}`);
  }

  return { status: "success", name };
}
