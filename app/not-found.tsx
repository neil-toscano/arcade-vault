import Link from "next/link";

export default function NotFound() {
  return (
    <div className="av-player fade-in max-w-[640px]!">
      <div className="crt">
        <div className="crt-screen">
          <div className="crt-content">
            <div>
              <div className="pixel neon-magenta flicker text-[clamp(40px,10vw,72px)]">404</div>
              <div className="pixel neon-yellow mt-5 text-xs tracking-[0.2em]!">SEÑAL PERDIDA</div>
              <p className="mx-auto mt-4 max-w-[32ch] font-mono text-[13px] leading-relaxed text-ink-dim">
                Este cartucho no está en el vault. Revisa la dirección o vuelve a la biblioteca.
              </p>
            </div>
          </div>
        </div>
        <div className="crt-bottom">
          <span className="led">SIN SEÑAL</span>
          <span>CANAL 404</span>
        </div>
      </div>
      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER AL VAULT
        </Link>
      </div>
    </div>
  );
}
