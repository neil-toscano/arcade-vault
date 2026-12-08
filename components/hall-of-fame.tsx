"use client";

import Link from "next/link";
import { useState } from "react";
import { useUser } from "@/components/user-provider";
import { GAMES } from "@/lib/games";
import { formatRank, formatScore, seededScores, type ScoreRow } from "@/lib/scores";

const TOP = ["top1", "top2", "top3"];

function PodiumSlot({ row, tier }: { row: ScoreRow; tier: "silver" | "bronze" }) {
  return (
    <div className={"podium-slot " + tier}>
      <div className="rank-num">{String(row.rank).padStart(2, "0")}</div>
      <div className="name">{row.name}</div>
      <div className="score">{formatScore(row.score)}</div>
      <div className="date">{row.date}</div>
    </div>
  );
}

export function HallOfFame() {
  const { user } = useUser();
  const [tab, setTab] = useState(GAMES[0].id);
  const game = GAMES.find((g) => g.id === tab) ?? GAMES[0];
  const rows = seededScores(tab.length * 23 + 7, 12);
  const youRank = 8 + (tab.length % 4);
  const youScore = rows[5].score - 2400;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA</p>
      </div>

      <div className="hall-tabs">
        {GAMES.map((g) => (
          <button key={g.id} className={"chip" + (tab === g.id ? " active" : "")} onClick={() => setTab(g.id)}>
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot row={rows[1]} tier="silver" />
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em]! text-gold">CAMPEÓN</div>
          <div className="rank-num mt-1 text-[36px]!">01</div>
          <div className="name">{rows[0].name}</div>
          <div className="score text-[20px]!">{formatScore(rows[0].score)}</div>
          <div className="date">{rows[0].date}</div>
        </div>
        <PodiumSlot row={rows[2]} tier="bronze" />
      </div>

      {/* key por juego: reinicia la animación escalonada al cambiar de tab */}
      <div className="hall-table" key={tab}>
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          <div key={r.name + i} className={"tr " + (TOP[i] ?? "")} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="rk">{formatRank(r.rank)}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{formatScore(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div className="tr you" style={{ animationDelay: `${rows.length * 50 + 50}ms` }}>
              <div className="rk text-yellow!">{formatRank(youRank)}</div>
              <div className="pl text-yellow!">{user.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">{formatScore(youScore)}</div>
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
