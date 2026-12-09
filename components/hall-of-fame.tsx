"use client";

import Link from "next/link";
import { useState } from "react";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";
import {
  formatRank,
  formatScore,
  seededScores,
  type ScoreRow,
} from "@/lib/scores";

const TOP = ["top1", "top2", "top3"];
const GLOBAL_TAB = "__global";

/** Fila con el juego opcional (solo en la pestaña GLOBAL). */
type HallRow = ScoreRow & { gameTitle?: string };

/** Slot del podio; sin fila (ranking real con menos de 3 entradas) muestra "—". */
function PodiumSlot({
  row,
  rank,
  tier,
}: {
  row?: HallRow;
  rank: number;
  tier: "silver" | "bronze";
}) {
  return (
    <div className={"podium-slot " + tier}>
      <div className="rank-num">{String(rank).padStart(2, "0")}</div>
      <div className="name">{row?.name ?? "—"}</div>
      <div className="score">{row ? formatScore(row.score) : "—"}</div>
      {row?.gameTitle && <div className="game">{row.gameTitle}</div>}
      <div className="date">{row?.date ?? " "}</div>
    </div>
  );
}

type Props = {
  /** Catálogo activo, en orden. */
  games: Game[];
  /** Top global (SPEC 06). `null` = error de lectura. */
  globalRows: HallRow[] | null;
  /** Puntuaciones reales por id de juego jugable (SPEC 05). `null` = error de lectura. */
  realScores?: Record<string, ScoreRow[] | null>;
};

export function HallOfFame({ games, globalRows, realScores = {} }: Props) {
  const { user } = useUser();
  const [tab, setTab] = useState(GLOBAL_TAB);
  const isGlobal = tab === GLOBAL_TAB;
  const game = isGlobal ? undefined : games.find((g) => g.id === tab);
  const isReal = isGlobal || tab in realScores;
  const rows: HallRow[] | null = isGlobal
    ? globalRows
    : isReal
      ? realScores[tab]
      : seededScores(tab.length * 23 + 7, 12);
  const list = rows ?? [];
  // "TU MEJOR MARCA" solo con datos mock: sin auth no se sabe qué filas reales son del usuario.
  const showYou = !!user && !isReal && !!game;
  const youRank = 8 + (tab.length % 4);
  const youScore = (list[5]?.score ?? 0) - 2400;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        <button
          className={"chip" + (isGlobal ? " active" : "")}
          onClick={() => setTab(GLOBAL_TAB)}
        >
          GLOBAL
        </button>
        {games.map((g) => (
          <button
            key={g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot row={list[1]} rank={2} tier="silver" />
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em]! text-gold">
            CAMPEÓN
          </div>
          <div className="rank-num mt-1 text-[36px]!">01</div>
          <div className="name">{list[0]?.name ?? "—"}</div>
          <div className="score text-[20px]!">
            {list[0] ? formatScore(list[0].score) : "—"}
          </div>
          {list[0]?.gameTitle && (
            <div className="game">{list[0].gameTitle}</div>
          )}
          <div className="date">{list[0]?.date ?? " "}</div>
        </div>
        <PodiumSlot row={list[2]} rank={3} tier="bronze" />
      </div>

      {/* key por pestaña: reinicia la animación escalonada al cambiar de tab */}
      <div className={"hall-table" + (isGlobal ? " global" : "")} key={tab}>
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          {isGlobal && <div>JUEGO</div>}
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows === null && (
          <div className="lb-empty error">RANKING NO DISPONIBLE</div>
        )}
        {rows?.length === 0 && (
          <div className="lb-empty">SÉ EL PRIMERO EN JUGAR</div>
        )}
        {list.map((r, i) => (
          <div
            key={r.name + i}
            className={"tr " + (TOP[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">{formatRank(r.rank)}</div>
            <div className="pl">{r.name}</div>
            {isGlobal && <div className="gm">{r.gameTitle}</div>}
            <div className="sc">{formatScore(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {showYou && user && game && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              className="tr you"
              style={{ animationDelay: `${list.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow!">{formatRank(youRank)}</div>
              <div className="pl text-yellow!">{user.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">
                {formatScore(youScore)}
              </div>
              <div className="dt">11/05/2026</div>
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
