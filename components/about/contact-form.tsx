"use client";

import { useActionState, useState, type FormEvent } from "react";
import { sendContact, type ContactInput, type ContactState } from "@/app/about/actions";

const EMPTY: ContactInput = { name: "", email: "", msg: "" };
const INITIAL: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, formAction, pending] = useActionState(sendContact, INITIAL);
  const [form, setForm] = useState<ContactInput>(EMPTY);
  const [shake, setShake] = useState(false);
  // Último resultado que el usuario ya cerró (REINTENTAR / ENVIAR OTRO MENSAJE).
  const [dismissed, setDismissed] = useState<ContactState | null>(null);

  const result = state.status !== "idle" && state !== dismissed ? state : null;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!form.name.trim() || !form.email.trim() || !form.msg.trim()) {
      e.preventDefault();
      setShake(true);
      setTimeout(() => setShake(false), 400);
    }
  };

  const reset = () => {
    setDismissed(state);
    setForm(EMPTY);
  };

  const retry = () => {
    if (state.status === "error") setForm(state.values);
    setDismissed(state);
  };

  return (
    <form className={"contact-form" + (shake ? " shake" : "")} action={formAction} onSubmit={onSubmit}>
      {!result ? (
        <>
          <div className="field">
            <label htmlFor="contact-name">NOMBRE</label>
            <input
              id="contact-name"
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="px_kai"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="jugador@vault.gg"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-msg">MENSAJE</label>
            <textarea
              id="contact-msg"
              name="msg"
              rows={5}
              value={form.msg}
              onChange={(e) => setForm({ ...form, msg: e.target.value })}
              placeholder="Cuéntanos qué tienes en mente…"
            ></textarea>
          </div>
          <button className="btn xl press w-full" type="submit" disabled={pending}>
            {pending ? "TRANSMITIENDO…" : "▶  ENVIAR MENSAJE"}
          </button>
        </>
      ) : (
        <div className={"terminal-success" + (result.status === "error" ? " is-error" : "")} aria-live="polite">
          <div className="term-bar">
            <span className="dot r"></span>
            <span className="dot y"></span>
            <span className="dot g"></span>
            <span className="term-title">VAULT-OS // TERMINAL</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            {result.status === "success" ? (
              <>
                <div className="line dim">[OK] Validando contenido…</div>
                <div className="line dim">[OK] Transmitiendo paquete…</div>
                <div className="line success">
                  &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {result.name.toUpperCase()}.
                  <span className="caret">_</span>
                </div>
                <div className="mt-[18px]">
                  <button className="btn ghost" type="button" onClick={reset}>
                    ENVIAR OTRO MENSAJE
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="line error">[ERR] {result.message}</div>
                <div className="line error">
                  &gt; TRANSMISIÓN FALLIDA.<span className="caret">_</span>
                </div>
                <div className="mt-[18px]">
                  <button className="btn ghost" type="button" onClick={retry}>
                    REINTENTAR
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
