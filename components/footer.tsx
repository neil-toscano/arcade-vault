import pkg from "@/package.json";

export function Footer() {
  return (
    <footer className="border-0 border-t border-solid border-line px-8 py-5 text-center font-mono text-[11px] tracking-[0.16em] text-ink-faint">
      © 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v{pkg.version}
    </footer>
  );
}
