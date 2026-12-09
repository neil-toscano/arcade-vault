import { formatRank, formatScore, type ScoreRow } from "@/lib/scores";

const TOP = ["top1", "top2", "top3"];

/** `rows: null` = error de lectura; `[]` = sin puntuaciones aún. */
export function Leaderboard({ rows }: { rows: ScoreRow[] | null }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {rows === null ? (
        <div className="lb-empty error">RANKING NO DISPONIBLE</div>
      ) : rows.length === 0 ? (
        <div className="lb-empty">SÉ EL PRIMERO EN JUGAR</div>
      ) : (
        rows.map((r, i) => (
          <div key={r.rank} className={"lb-row " + (TOP[i] ?? "")}>
            <div className="rk">{formatRank(r.rank)}</div>
            <div className="pl">
              {r.name}
              <div className="text-[10px] tracking-[0.1em] text-ink-faint">
                {r.date}
              </div>
            </div>
            <div className="sc">{formatScore(r.score)}</div>
          </div>
        ))
      )}
    </div>
  );
}
