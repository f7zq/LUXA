// Owner panel client for the robot: settings, model, approved answers, the gap queue and usage.
// Every call is an owner-only server function (owner role + second factor); the panel decides nothing itself.
import { rpc } from '../auth/api';
import type { Banned, CannedReply, LogRow, LookupRow, ModCounts, ModReport, Standing } from './moderation';
import type { BadgeResult, PointsResult, PointsState } from './points';

export type Provider = { name: string; base_url: string; model: string; key_env: string; ord: number; enabled: boolean };
export type BotSettings = { enabled: string; daily_adult: string; daily_minor: string; daily_kids: string; max_tokens: string; gap_keep_days: string; providers: Provider[]; needs_model: boolean };
export type Answer = { key: string; question: string; answer_ar: string; answer_en: string | null; uses: number; source: string; approved_at: string };
export type Gap = { id: string; question: string; age_band: string; times: number; asked_at: string; expires_at: string; draft: string | null; days_left: number };
export type Usage = { days: { day: string; model_calls: number; cache_hits: number; failed: number }[]; providers: { provider: string; calls: number }[]; modes: { mode: string; calls: number }[]; gaps_new: number; answers_approved: number; today_calls: number };

export const botSettings = () => rpc('admin_bot_settings') as Promise<BotSettings>;
export const setSettingText = (key: string, value: string) => rpc('admin_set_setting_text', { p_key: key, p_value: value }) as Promise<void>;
export const setProvider = (name: string, model: string, ord: number, enabled: boolean) => rpc('admin_bot_provider_set', { p_name: name, p_model: model, p_ord: ord, p_enabled: enabled }) as Promise<void>;
export const botAnswers = (search = '') => rpc('admin_bot_answers', { p_search: search || null }) as Promise<Answer[]>;
export const approveAnswer = (question: string, answer: string) => rpc('admin_bot_answer_approve', { p_question: question, p_answer_ar: answer, p_answer_en: null, p_source: 'owner' }) as Promise<string>;
export const deleteAnswer = (key: string) => rpc('admin_bot_answer_delete', { p_key: key }) as Promise<void>;
export const botGaps = () => rpc('admin_bot_gaps') as Promise<Gap[]>;
export const gapDraft = (id: string, draft: string) => rpc('admin_bot_gap_draft', { p_id: id, p_draft: draft }) as Promise<void>;
export const gapApprove = (id: string, answer: string) => rpc('admin_bot_gap_approve', { p_id: id, p_answer_ar: answer, p_answer_en: null }) as Promise<string>;
export const gapDelete = (id: string) => rpc('admin_bot_gap_delete', { p_id: id }) as Promise<void>;
export const botUsage = (days = 14) => rpc('admin_bot_usage', { p_days: days }) as Promise<Usage>;

// ---- manual payments (owner queue, receipt viewer, settings, plan prices) ----
export type PayOrder = {
  id: string; ref_code: string; user: string | null; plan: string; amount: number; status: 'pending' | 'confirmed' | 'rejected' | 'cancelled';
  ref: string | null; target: string | null; receipt: string | null; receipt_viewed_at: string | null; keep_days: number;
  attempts: number; created_at: string; decided_at: string | null;
};
export type PayEvent = { actor: string | null; action: string; reason: string | null; at: string };
export type AdminPlan = { code: string; name: string; months: number; price: number; segment: string; active: boolean };

export const payOrders = () => rpc('admin_payment_orders') as Promise<PayOrder[]>;
export const payConfirm = (id: string, plan: string | null = null) => rpc('admin_payment_confirm', { p_order: id, p_plan: plan }) as Promise<{ activated_for: string; plan: string; expires_at: string }>;
export type FoundUser = { id: string; username: string; name: string; kids: boolean; plan: string | null; expires_at: string | null; expired: boolean | null };
export const findUser = (q: string) => rpc('admin_find_user', { p_q: q }) as Promise<FoundUser[]>;
export const manualPay = (user: string, plan: string, ref: string, note: string) =>
  rpc('admin_payment_manual', { p_user: user, p_plan: plan, p_ref: ref || null, p_note: note || null }) as Promise<{ order: string; ref_code: string; for: string; kids: boolean; plan: string; months: number; price: number; expires_at: string }>;
export const payReject = (id: string, reason: string) => rpc('admin_payment_reject', { p_order: id, p_reason: reason }) as Promise<void>;
export const payEvents = (id: string) => rpc('admin_payment_events', { p_order: id }) as Promise<PayEvent[]>;
export const adminPlans = () => rpc('admin_plans') as Promise<AdminPlan[]>;
export type CapacityMode = 'free' | 'expanded';
export const adminCapacityMode = () => rpc('admin_capacity_mode') as Promise<{ mode: CapacityMode }> ;
export const setAdminCapacityMode = (mode: CapacityMode) => rpc('admin_capacity_set', { p_mode: mode }) as Promise<{ mode: CapacityMode }>;

export type ResourceSettings = {
  quota_bytes: number; quota_mb: number; used_bytes: number; object_bytes: number; reserved_bytes: number;
  usage_tracked: boolean; unmeasured_objects: number; chat_images_enabled: boolean; receipts_enabled: boolean; updated_at: string;
};
export const adminResourceSettings = () => rpc('admin_resource_settings') as Promise<ResourceSettings>;
export const setResourceControl = (key: string, value: string) =>
  rpc('admin_resource_set', { p_key: key, p_value: value }) as Promise<ResourceSettings>;
export type AdminPayConfig = { enabled: boolean; wallet: string; instructions: string; support_contact: string; review_hours: string; keep_days: string };
/** The owner's own payment settings, wallet number included. Customers never get it (payment_config carries no number). */
export const adminPayConfig = () => rpc('admin_pay_config') as Promise<AdminPayConfig>;

// ---- closed accounts and the 30-day retention window (4 Dec) ----
export type ClosedAccount = { user: string; username: string | null; name: string | null; requested_at: string; purge_after: string; purged: boolean; days_left: number };
export const adminClosures = () => rpc('admin_closures') as Promise<ClosedAccount[]>;
export const adminRestoreAccount = (user: string) => rpc('admin_restore_account', { p_user: user }) as Promise<{ user: string; closed: boolean }>;
export const adminPurgeAccount = (user: string) => rpc('admin_purge_account', { p_user: user }) as Promise<{ user: string; purged: boolean }>;

// ---- kids accounts (4 Dec): the signup notice, approve with the child's system, cancel, and a later change ----
export type KidsSignup = { id: number; user: string; username: string | null; name: string | null; at: string; handled: boolean; locked: boolean; games: boolean; plan: string | null };
export type KidsApprove = { user: string; plan: string; locked: boolean; games: boolean; expires_at: string };
export const kidsSignups = () => rpc('admin_kids_signups') as Promise<KidsSignup[]>;
export const kidsApprove = (alert: number, plan: string, games: boolean) =>
  rpc('admin_kids_approve', { p_alert: alert, p_plan: plan, p_games: games }) as Promise<KidsApprove>;
export const kidsCancel = (alert: number) => rpc('admin_kids_cancel', { p_alert: alert }) as Promise<{ user: string; locked: boolean }>;
export const kidsSetGames = (user: string, games: boolean) => rpc('admin_kids_set_games', { p_user: user, p_games: games }) as Promise<{ user: string; games: boolean }>;
export const setPlan = (code: string, price: number, active: boolean | null) => rpc('admin_plan_set', { p_code: code, p_price: price, p_active: active }) as Promise<{ price_before: number; price_after: number }>;

// ---- moderation (slice 7): the inbox, decisions, member actions, the log and the banned list ----
export type { Banned, CannedReply, LogRow, LookupRow, ModCounts, ModReport, Standing };
export type ModInbox = { counts: ModCounts; items: ModReport[] };
export type ModResult = { state: string; approvals?: number; target?: string; standing?: Standing };

export const modReports = (status = 'open') => rpc('admin_reports', { p_status: status }) as Promise<ModInbox>;
export const modDecide = (id: number, action: string, reason: string | null, days: number | null) =>
  rpc('admin_report_decide', { p_id: id, p_action: action, p_reason: reason, p_days: days }) as Promise<ModResult>;
export const modClaim = (id: number, on: boolean) =>
  rpc('admin_report_claim', { p_report: id, p_on: on }) as Promise<{ id: number; assigned_to: string | null }>;
export const modReplies = () => rpc('admin_replies') as Promise<CannedReply[]>;
export const modReplyAdd = (body: string) => rpc('admin_reply_add', { p_body: body }) as Promise<{ id: number }>;
export const modReplyDel = (id: number) => rpc('admin_reply_del', { p_id: id }) as Promise<{ deleted: boolean }>;
export const modLookup = (q: string) => rpc('admin_user_lookup', { p_q: q }) as Promise<LookupRow[]>;
// ---- points (phase 9): gift or take back points and badges, and read one member's state ----
export const pointsState = (user: string) => rpc('admin_points_state', { p_user: user }) as Promise<PointsState>;
export const giftPoints = (user: string, amount: number, reason: string) =>
  rpc('admin_gift_points', { p_user: user, p_amount: amount, p_reason: reason }) as Promise<PointsResult>;
export const revokePoints = (user: string, amount: number, reason: string) =>
  rpc('admin_revoke_points', { p_user: user, p_amount: amount, p_reason: reason }) as Promise<PointsResult>;
export const giftBadge = (user: string, code: string) => rpc('admin_gift_badge', { p_user: user, p_code: code }) as Promise<BadgeResult>;
export const revokeBadge = (user: string, code: string) => rpc('admin_revoke_badge', { p_user: user, p_code: code }) as Promise<BadgeResult>;

export const modUserAction = (user: string, action: string, reason: string | null, days: number | null) =>
  rpc('admin_user_moderate', { p_user: user, p_action: action, p_reason: reason, p_days: days }) as Promise<ModResult>;
export const modActionLog = (user: string | null = null, limit = 50) =>
  rpc('admin_action_log', { p_user: user, p_limit: limit }) as Promise<LogRow[]>;
export const modBanned = () => rpc('admin_banned') as Promise<Banned[]>;
export const modBulk = (ids: number[], action: string, reason: string | null, days: number | null) =>
  rpc('admin_reports_bulk', { p_ids: ids, p_action: action, p_reason: reason, p_days: days }) as Promise<{ done: number[]; failed: { id: number; error: string }[] }>;

// ---- supervision (phase 8): the archive, appeals answered by someone else, shared devices, and a read-only member view ----
export type ArchiveRow = { id: number; kind: 'post' | 'comment' | 'chat'; target_id: number; body: string; at: string; restored_at: string | null; author: CommWho | null; report_id: number | null };
export type Appeal = { id: number; body: string; status: string; at: string; member: CommWho; what: string; days: number | null; reason: string | null; actor: CommWho | null; mine: boolean };
export type DupGroup = { device: string; size: number; users: { username: string; name: string; joined: string; seen: string }[] };
export type ViewAs = {
  profile: { found: boolean; username?: string; display_name?: string; level?: string; role?: string; counters?: Record<string, number> };
  standing: { warnings: number; suspended_until: string | null; banned_at: string | null; ban_kind: string | null };
  roles: string[]; trust: { points: number; level: string }; posts: number; comments: number; unread: number; staff_ui_hidden: string[];
};
export const supArchive = (limit = 50) => rpc('admin_archive', { p_limit: limit }) as Promise<ArchiveRow[]>;
export const supArchiveExport = () => rpc('admin_archive_export') as Promise<{ rows: number; capped: boolean; csv: string }>;
export type FeedHealth = {
  posts_24h: number; posts_7d: number; comments_7d: number; authors_7d: number; pending_review: number;
  reports_open: number; reports_7d: number; reports_closed_7d: number; removed_7d: number; archive_open: number;
  unanswered_7d: number; with_link_7d: number;
  reasons: { reason: string; n: number }[];
  daily: { day: string; posts: number; comments: number; reports: number }[];
  reported: { post: string; n: number }[];
};
export const feedHealth = () => rpc('admin_feed_health') as Promise<FeedHealth>;
export const supRestore = (id: number) => rpc('admin_archive_restore', { p_id: id }) as Promise<{ kind: string; id: number; original: number }>;
export const supAppeals = () => rpc('admin_appeals') as Promise<Appeal[]>;
export const supAppealDecide = (id: number, decision: string, note: string | null) =>
  rpc('admin_appeal_decide', { p_id: id, p_decision: decision, p_note: note }) as Promise<void>;
export const supDuplicates = () => rpc('admin_duplicates') as Promise<DupGroup[]>;
export const supViewAs = (username: string) => rpc('admin_view_as', { p_username: username }) as Promise<ViewAs>;

// ---- site settings (slice 9): the owner's texts, switches and support numbers, plus the change log ----
export type SiteSettings = {
  texts: { site_title: string; site_tagline: string; founder_bio: string; support_message: string; support_contact: string };
  switches: { support_enabled: boolean; support_period: 'once' | 'month' | 'both'; support_thanks: boolean; registration_open: boolean; lang_enabled: boolean; bot_enabled: boolean; pay_enabled: boolean };
  numbers: { support_amount_low: number; support_amount_mid: number; support_amount_high: number; support_free_min: number; support_free_max: number; ad_free_days: number };
  audit: { key: string; old: string | null; new: string | null; at: string }[];
};
export const siteSettings = () => rpc('admin_site_settings') as Promise<SiteSettings>;
export const setSiteText = (key: string, value: string) => rpc('admin_set_site_text', { p_key: key, p_value: value }) as Promise<void>;
export const setSiteNumber = (key: string, value: number) => rpc('admin_set_site_number', { p_key: key, p_value: value }) as Promise<void>;

export type StreakBonus = { three: number; seven: number; thirty: number; paid?: number };
export const streakBonus = () => rpc('streak_bonus_view') as Promise<StreakBonus>;
export const setStreakBonus = (three: number, seven: number, thirty: number) =>
  rpc('admin_streak_bonus', { p_three: three, p_seven: seven, p_thirty: thirty }) as Promise<StreakBonus>;

export type AdminEvent = { id: number; kind: string; title: string; body: string; metric: string; goal: number; reward_xp: number; multiplier: number; starts_at: string; ends_at: string; active: boolean; running: boolean; joined: number; claimed: number; finished: boolean };
export const adminEvents = () => rpc('admin_events') as Promise<{ items: AdminEvent[] }>;
export const saveEvent = (a: { id: number | null; kind: string; title: string; body: string; metric: string; goal: number; reward: number; multiplier: number; starts: string; ends: string; active: boolean }) =>
  rpc('admin_event_save', { p_id: a.id, p_kind: a.kind, p_title: a.title, p_body: a.body, p_metric: a.metric, p_goal: a.goal, p_reward: a.reward, p_multiplier: a.multiplier, p_starts: a.starts, p_ends: a.ends, p_active: a.active }) as Promise<{ id: number; title: string }>;
export const finishEvent = (id: number) => rpc('admin_event_finish', { p_id: id }) as Promise<{ finished: boolean; winners: number }>;

export type MonitorFinding = { check: string; severity: 'critical' | 'warn' | 'info'; line: string; detail: Record<string, unknown>; at: string };
export type MonitorRunRow = { id: number; started: string; finished: string | null; findings: number; failed: string | null };
export type MonitorReport = { days: number; findings: MonitorFinding[]; runs: MonitorRunRow[]; last_run: string | null; critical: number; warn: number; info: number };
export const monitorReport = (days = 1) => rpc('admin_monitor_report', { p_days: days }) as Promise<MonitorReport>;
export const monitorRun = () => rpc('admin_monitor_run') as Promise<{ run: number; findings: number; failed: string[] }>;

// ---- phase 5: IP bans, backups, the notification test and the panel change log ----
export type IpBan = { ip: string; note: string | null; at: string; expires: string | null; actor: string };
export type LogEntry = { kind: string; action: string; target: string | null; detail: string | null; actor: string; at: string };
export type BackupRun = { id: number; kind: string; status: string; at: string; finished: string | null; bytes: number | null; sha256: string | null; location: string | null; tables: number | null; rows: number | null; note: string | null };
export type ExportInfo = { last: string | null; last_at: string | null; last_status: string | null; last_rows: number | null; last_files: number | null; last_bytes: number | null; schedule_ar: string | null; schedule_en: string | null; keep_weeks: string | null };
export type Backups = { runs: BackupRun[]; pending: number; last_ok: string | null; export: ExportInfo };
export type WarnCounts = { limit: number; rows: { user: string; n: number }[] };

export const ipBans = () => rpc('admin_ip_bans') as Promise<IpBan[]>;
export const addIpBan = (ip: string, note: string, days: number | null) => rpc('admin_ip_ban', { p_ip: ip, p_note: note || null, p_days: days }) as Promise<void>;
export const removeIpBan = (ip: string) => rpc('admin_ip_unban', { p_ip: ip }) as Promise<void>;
export const adminLog = (limit = 100) => rpc('admin_log', { p_limit: limit }) as Promise<LogEntry[]>;
export const notifyTest = (user: string | null = null) => rpc('admin_notify_test', { p_user: user }) as Promise<number>;
export const warnCounts = () => rpc('admin_warn_counts') as Promise<WarnCounts>;
export const backups = () => rpc('admin_backups') as Promise<Backups>;
export const requestBackup = () => rpc('admin_backup_request') as Promise<number>;

// Community controls: the same panel writes the clubs, the discussion, the stories queue, the question of the day and
// the honorary marks. A member is named by @username, which the server turns into an account.
export type CommClub = { slug: string; name_ar: string; members: number };
export type CommWho = { name: string; username: string; avatar?: string | null; premium?: boolean };
export type CommState = {
  clubs: CommClub[];
  discussion: { topic: string; starts_at: string } | null;
  pending: { id: number; title: string; author: CommWho }[];
  month: { member: CommWho; note: string | null; month: string } | null;
  question: { question: string; options: string[]; answer: number } | null;
  titles: { member: CommWho; title: string }[];
  experts: { member: CommWho; expert_in: string }[];
};
export const communityState = () => rpc('admin_community_state') as Promise<CommState>;
export const communitySet = (kind: string, a: string | null, b: string | null = null, username: string | null = null) =>
  rpc('admin_community_set', { p_kind: kind, p_a: a, p_b: b, p_username: username }) as Promise<void>;
export const questionSet = (question: string, options: string[], answer: number) =>
  rpc('admin_question_set', { p_question: question, p_options: options, p_answer: answer }) as Promise<void>;

// ---- events and the streak freeze (phase 9): the owner writes the event window, and grants a paid freeze day ----
export type FreezeRow = { member: CommWho; day: string; week: string };
export const freezeGrant = (username: string, day: string | null) => rpc('admin_freeze_grant', { p_username: username, p_day: day }) as Promise<{ member: CommWho; day: string; week: string }>;
export const freezeList = () => rpc('admin_freeze_list') as Promise<FreezeRow[]>;

// ---- phase 12: the numbers page — a daily series, this week against last, the peak hours, the level spread,
// the busiest and the quiet members, retention by signup week, and the CSV export.
export type StatDay = { day: string; signups: number; active: number; lessons: number; xp: number };
export type StatWindow = { signups: number; active: number; lessons: number; xp: number; posts: number };
export type StatAlert = { metric: string; now: number; prev: number; pct: number };
export type StatHour = { hour: number; n: number };
export type StatLevel = { level: number; n: number };
export type StatTop = { name: { name: string; username: string }; xp: number };
export type StatCohort = { week: string; size: number; w1: number; w2: number; w3: number };
export type AdminStats = {
  days: number; daily: StatDay[]; week: { start: string; now: StatWindow; prev: StatWindow };
  alerts: StatAlert[]; hours: StatHour[]; levels: StatLevel[]; top: StatTop[];
  idle: number; idle_sample: { name: string; username: string }[]; retention: StatCohort[];
  // where visitors came from and which public pages they opened (phase 12); members are counted separately
  visits: number; sources: { source: string; n: number }[]; paths: { path: string; n: number }[];
};
export const adminStats = (days = 30) => rpc('admin_stats', { p_days: days }) as Promise<AdminStats>;
export const adminExport = (kind: 'members' | 'xp' | 'activity') => rpc('admin_export', { p_kind: kind }) as Promise<{ kind: string; rows: number; capped: boolean; csv: string }>;

// ---- phase 12: the expired-data cleanup. The server decides what has outlived its retention; the page only asks.
export type PurgeCounts = Record<string, number | string>;
export const purgeExpired = () => rpc('admin_purge_expired') as Promise<PurgeCounts>;

// ---- phase 12: the library in from a file. The preview writes nothing; the same rows write when the owner says so.
export type ImportError = { row: number; code: string };
export type ImportReport = { dry: boolean; rows: number; created: number; updated: number; failed: number; errors: ImportError[] };
export const importLibrary = (rows: Record<string, string>[], dry: boolean) =>
  rpc('admin_import_library', { p_rows: rows, p_dry: dry }) as Promise<ImportReport>;
export const exportLibrary = () => rpc('admin_export_library') as Promise<{ rows: number; csv: string }>;

// ---- phase 12: the banner and the accent. One owner call writes both, and every visitor reads them through site_skin.
export type Accent = 'gold' | 'navy' | 'green' | 'rose';
export type BannerCfg = {
  title_ar: string; title_en: string; body_ar: string; body_en: string; href: string;
  active: boolean; from: string; to: string; accent: Accent;
};
export const adminBanner = () => rpc('admin_banner') as Promise<BannerCfg>;
export const saveBanner = (b: BannerCfg) => rpc('admin_set_banner', { p_banner: b }) as Promise<void>;

// ---- phase 12: the fixed pages' own text. Empty means the built-in page stays.
export type Pages = { privacy: string; terms: string };
export const adminPages = () => rpc('admin_pages') as Promise<Pages>;
export const setPage = (kind: 'privacy' | 'terms', body: string) => rpc('admin_set_page', { p_kind: kind, p_body: body }) as Promise<void>;

// ---- phase 12: merging duplicates. A preview counts, the merge moves the learning record and closes the duplicate.
export type MergeResult = {
  state: 'preview' | 'merged' | 'refused'; keep?: string; closed?: string; why?: string;
  moved?: Record<string, number>; posts?: number; comments?: number; chat?: number; payments?: number; appeals?: number;
};
export const mergeAccounts = (keep: string, drop: string, confirm: string, dry = true) =>
  rpc('admin_merge_accounts', { p_keep: keep, p_drop: drop, p_confirm: confirm, p_dry: dry }) as Promise<MergeResult>;

// ---- phase 12: ads. One global switch, one row per place, and the list of members whose ads are off.
export type AdSlotCfg = { slot: string; enabled: boolean; starts: string | null; ends: string | null; repeat: number; note: string | null; unit: string | null };
export type AdBlock = { user: string; until: string; note: string | null };
export type AdsCfg = { enabled: boolean; publisher: string; test: boolean; slots: AdSlotCfg[]; blocks: AdBlock[] };
export const ads = () => rpc('admin_ads') as Promise<AdsCfg>;
export const saveAds = (enabled: boolean, publisher: string, test: boolean) => rpc('admin_ads_set', { p_enabled: enabled, p_publisher: publisher, p_test: test }) as Promise<void>;
export const saveAdSlot = (s: AdSlotCfg) => rpc('admin_ad_slot', {
  p_slot: s.slot, p_enabled: s.enabled, p_starts: s.starts, p_ends: s.ends, p_repeat: s.repeat, p_note: s.note, p_unit: s.unit,
}) as Promise<void>;
export const blockAds = (username: string, days: number) => rpc('admin_ad_block', { p_username: username, p_days: days, p_note: null }) as Promise<void>;
export const unblockAds = (username: string) => rpc('admin_ad_unblock', { p_username: username }) as Promise<void>;

// ---- phase 12: the first post of a new member waits here for a human.
export type PendingPost = { id: number; author: { name: string; username: string; avatar?: string | null }; body: string; at: string; note?: string | null };
export const reviewPosts = () => rpc('admin_review_posts') as Promise<{ items: PendingPost[] }>;
export const reviewPost = (id: number, ok: boolean) => rpc('admin_review_post', { p_id: id, p_ok: ok }) as Promise<void>;

/** Owner or admin sets a one-time temporary password for a member. The server makes it, ends their sessions and shows it once. */
export const adminResetPassword = (user: string) => rpc('admin_reset_password', { p_user: user }) as Promise<string>;

export type BlockedWord = { id: number; word: string };
export const wordsList = () => rpc('admin_words') as Promise<BlockedWord[]>;
export const wordAdd = (word: string) => rpc('admin_word_add', { p_word: word }) as Promise<BlockedWord[]>;
export const wordRemove = (id: number) => rpc('admin_word_remove', { p_id: id }) as Promise<BlockedWord[]>;

export type Online = { now: number; hour: number };
export const adminOnline = () => rpc('admin_online') as Promise<Online>;

export type Idle = { username: string; name: string; joined: string; last_active: string | null; days_idle: number };
export type MemberFile = {
  member: { username: string; name: string }; joined: string; last_active: string | null; days_idle: number;
  standing: { warnings: number; suspended: boolean; suspended_until: string | null; banned_at: string | null };
  roles: string[]; trust: { points: number; level: string }; posts: number; comments: number;
  reports_against: { total: number; open: number }; reports_filed: number; actions: Record<string, number>;
  recent_actions: { action: string; reason: string | null; days: number | null; at: string; by: { username: string; name: string } | null }[];
  appeals_open: number; language_warnings: number; devices: number;
};
/** Members not seen for a number of days; the server clamps the window and leaves staff out. */
export const supInactive = (days: number) => rpc('admin_inactive_members', { p_days: days }) as Promise<{ days: number; items: Idle[] }>;
/** One member's supervision facts in one answer, read only. */
export const supMemberFile = (username: string) => rpc('admin_member_file', { p_username: username }) as Promise<MemberFile>;

// Owner-controlled access for every arcade game; the database enforces these settings on play and room APIs.
export type AdminGameAccess = { id: string; title: string; title_en: string; category: string; access_mode: 'free' | 'premium' | 'disabled'; default_mode: 'free' | 'premium'; updated_at: string | null };
export type GameAccessMode = AdminGameAccess['access_mode'];
export const adminGameAccess = () => rpc('admin_game_access') as Promise<AdminGameAccess[]>;
export const setGameAccess = (game: string, mode: GameAccessMode) => rpc('admin_game_access_set', { p_game: game, p_mode: mode }) as Promise<{ id: string; access_mode: GameAccessMode }>;
export const setAllGamesAccess = (mode: GameAccessMode) => rpc('admin_game_access_set_all', { p_mode: mode }) as Promise<{ mode: GameAccessMode; updated: number }>;

// ---- owner-managed 90-day curriculum; the server validates and enforces all unlock rules ----
export type CurriculumDayCount = { day: number; count: number };
export type AdminCurriculumStatus = { published: boolean; enrolled: number; assigned_activities: number; days: CurriculumDayCount[] };
export type CurriculumCatalogItem = { activity_id: string; level: string; unit: string; title: string; question_count: number; assigned_day: number | null };
export type CurriculumAssignedItem = { activity_id: string; title: string; level: string; unit: string };
export const adminCurriculumStatus = () => rpc('admin_curriculum_status') as Promise<AdminCurriculumStatus>;
export const adminCurriculumCatalogue = (search = '') => rpc('admin_curriculum_catalogue', { p_search: search || null }) as Promise<CurriculumCatalogItem[]>;
export const adminCurriculumDay = (day: number) => rpc('admin_curriculum_day_get', { p_day: day }) as Promise<CurriculumAssignedItem[]>;
export const saveCurriculumDay = (day: number, activityIds: string[]) => rpc('admin_curriculum_day_set', { p_day: day, p_activity_ids: activityIds }) as Promise<{ day: number; activities: number }>;
export const publishCurriculum = (publish: boolean) => rpc('admin_curriculum_publish', { p_publish: publish }) as Promise<{ published: boolean; days: number }>;
