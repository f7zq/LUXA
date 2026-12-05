// The arcade's server side: the catalogue, the score and the XP, the board, and the temporary rooms. The server never
// plays: it keeps the result, the XP and the room, and checks every permission.
import { rpc } from '../auth/api';

export type GameRow = { id: string; title: string; title_en: string; category: string; free: boolean; access_mode?: 'free' | 'premium' | 'disabled'; disabled?: boolean; min_level: number; locked: boolean; best: number | null; elo: number | null; plays: number };
export type BoardRow = { name: { name: string; username: string }; score: number; mine: boolean };
export type Board = { mine: number | null; top: BoardRow[] };
export type Lobby = { code: string; game: string; title: string; host: { name: string }; mine: boolean; status: string; players: number; in: boolean };
export type LobbyState = { code: string; game: string; status: string; host: boolean; ends_at: string | null; players: { name: { name: string }; score: number; mine: boolean; host: boolean }[] };

export const gameList = () => rpc('game_list') as Promise<{ level: number; items: GameRow[] }>;
export const gameScore = (game: string, score: number, dur: number) => rpc('game_score', { p_game: game, p_score: score, p_dur: dur }) as Promise<{ xp: number; best: number; elo: number | null }>;

// The weekly league: my standing in each game's league, and the table of one game's tiers.
export type LeagueItem = { game: string; title: string; tier: number; points: number; rank: number; in_group: number; rating: number | null; promote: number; relegate: number };
export type League = { week: string; items: LeagueItem[] };
export type LeagueRow = { name: { name: string; username: string }; points: number; mine: boolean };
export type LeagueTable = { week: string; tiers: { tier: number; rows: LeagueRow[] }[] };

export const leagueMe = () => rpc('league_me') as Promise<League>;
export const leagueBoard = (game: string) => rpc('league_board', { p_game: game }) as Promise<LeagueTable>;
export const gameBoard = (game: string) => rpc('game_board', { p_game: game }) as Promise<Board>;
export const lobbyCreate = (game: string) => rpc('lobby_create', { p_game: game }) as Promise<{ code: string }>;
export const lobbyJoin = (code: string) => rpc('lobby_join', { p_code: code }) as Promise<{ code: string }>;
export const lobbyLeave = (code: string) => rpc('lobby_leave', { p_code: code });
export const lobbyList = (game?: string) => rpc('lobby_list', { p_game: game ?? null }) as Promise<{ items: Lobby[] }>;
export const lobbyStart = (code: string) => rpc('lobby_start', { p_code: code });
export const lobbyState = (code: string) => rpc('lobby_state', { p_code: code }) as Promise<LobbyState>;
export const lobbyScore = (code: string, score: number) => rpc('lobby_score', { p_code: code, p_score: score }) as Promise<{ xp: number }>;

/** A refused room or a bad score reads as one line on the page. */
export function errKey(e: unknown): string {
  const m = String((e as Error)?.message ?? '');
  if (m.includes('full')) return 'gRoomFull';
  if (m.includes('already started')) return 'gStarted';
  if (m.includes('room closed') || m.includes('not playing')) return 'gClosed';
  if (m.includes('not found')) return 'gNotFound';
  if (m.includes('too many')) return 'gTooMany';
  return 'errGeneric';
}

// Bus complete: the room's five answers on one letter, three rounds, and the objection vote.
export type BusMine = { human: string | null; animal: string | null; plant: string | null; object: string | null; country: string | null; stopped: boolean } | null;
export type BusState = {
  started: boolean; round?: number; letter?: string; closed?: boolean; left?: number; mine?: BusMine;
  submitted?: number; players: number;
  scores: { name: { name: string }; score: number; mine: boolean }[];
  round_points?: { name: { name: string }; category: string; word: string | null; points: number }[];
};
export const busStart = (code: string) => rpc('bus_start', { p_code: code });
export const busSubmit = (code: string, a: Record<string, string>, stop: boolean) =>
  rpc('bus_submit', { p_code: code, p_human: a.human ?? '', p_animal: a.animal ?? '', p_plant: a.plant ?? '', p_object: a.object ?? '', p_country: a.country ?? '', p_stop: stop }) as Promise<{ round: number; closed: boolean }>;
export const busState = (code: string) => rpc('bus_state', { p_code: code }) as Promise<BusState>;
export const busNext = (code: string) => rpc('bus_next', { p_code: code }) as Promise<{ done?: boolean; round?: number; letter?: string }>;
export const busObject = (code: string, target: string, category: string) => rpc('bus_object', { p_code: code, p_target: target, p_category: category, p_accept: true }) as Promise<{ accepted: boolean; taken_back?: number }>;
