// Teams client (migration 037/039): thin typed wrappers over the server functions. The server decides the size,
// the captain rank, the level, who may join and what a kids-mode member sees; the page only renders.
import { rpc } from '../auth/api';

export type Roster = { id: string; username: string; name: string | null; avatar: string | null; role: 'captain' | 'member'; level: number };
export type Team = {
  id: number; name: string; logo: string; level: number; private: boolean; kids: boolean;
  members: number; cap: number; ready: boolean; mine: boolean; captain: boolean;
  code: string | null; roster: Roster[];
};
export type TeamRow = Team;
export type TeamsList = { mine: Team | null; cap: number; ready_min: number; logos: string[]; kids: boolean; items: TeamRow[] };
export type BoardRow = { id: number; name: string; logo: string; level: number; members: number; week_xp: number; all_xp: number; trophies: number; mine: boolean };
export type Board = { week_start: string; mine: number | null; items: BoardRow[] };

export const teamsList = () => rpc('teams_list') as Promise<TeamsList>;
export const teamCreate = (name: string, logo: string, priv: boolean) => rpc('team_create', { p_name: name, p_logo: logo, p_private: priv }) as Promise<Team>;
export const teamJoin = (id: number) => rpc('team_join', { p_team: id }) as Promise<Team>;
export const teamJoinCode = (code: string) => rpc('team_join_code', { p_code: code }) as Promise<Team>;
export const teamLeave = () => rpc('team_leave') as Promise<{ left: boolean; team_closed: boolean }>;
export const teamKick = (user: string) => rpc('team_kick', { p_user: user }) as Promise<Team>;
export const teamUpdate = (name: string | null, logo: string | null, priv: boolean | null) =>
  rpc('team_update', { p_name: name, p_logo: logo, p_private: priv }) as Promise<Team>;
export const teamRotateCode = () => rpc('team_code_rotate') as Promise<Team>;
export const teamsBoard = () => rpc('teams_board') as Promise<Board>;

/** The name limits the server enforces, repeated here so the form never sends an obvious refusal. */
export const NAME_MIN = 3;
export const NAME_MAX = 40;

/** One challenge as the server writes it: the two teams, the measure, the clock and what I may do about it. */
export type Challenge = {
  id: number; metric: 'lessons' | 'units' | 'xp'; goal: number;
  status: 'invited' | 'running' | 'finished' | 'declined' | 'canceled';
  starts_at: string | null; ends_at: string | null; hours_left: number | null;
  winner: number | null; score_a: number; score_b: number;
  a: Team; b: Team; i_am_a: boolean; i_am_b: boolean;
  can_accept: boolean; can_decline: boolean; can_cancel: boolean;
};
export type Challenges = { team: Team | null; live: Challenge | null; items: Challenge[] };
export type Trophy = { id: number; metric: string; goal: number; score_a: number; score_b: number; won_at: string; against: Team };
export type Cabinet = { team: Team | null; items: Trophy[] };

export const challengesMine = () => rpc('challenges_mine') as Promise<Challenges>;
export const challengeCreate = (team: number, metric: string, goal: number | null) =>
  rpc('challenge_create', { p_team: team, p_metric: metric, p_goal: goal }) as Promise<Challenge>;
export const challengeAccept = (id: number) => rpc('challenge_accept', { p_id: id }) as Promise<Challenge>;
export const challengeDecline = (id: number) => rpc('challenge_decline', { p_id: id }) as Promise<Challenge>;
export const challengeCancel = (id: number) => rpc('challenge_cancel', { p_id: id }) as Promise<Challenge>;
export const teamTrophies = (team: number) => rpc('team_trophies', { p_team: team }) as Promise<Cabinet>;

/** The archive: every challenge my team has been in that is over, with the tally the server counts. */
export type ArchiveItem = Challenge & { result: 'won' | 'lost' | 'draw' | 'declined' | 'canceled' };
export type Archive = { team: Team | null; tally: { won?: number; lost?: number; draw?: number; unplayed?: number }; items: ArchiveItem[] };

export const challengesArchive = (limit = 20) => rpc('challenges_archive', { p_limit: limit }) as Promise<Archive>;
