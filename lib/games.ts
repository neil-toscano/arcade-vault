// Tipos y constantes del catálogo, seguros para Client Components.
// La lectura desde Supabase vive en `lib/games-db.ts` (solo servidor).

export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  /** true = motor real que guarda puntuaciones en Supabase. */
  playable: boolean;
};

export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;
export type CategoryFilter = (typeof CATS)[number];
