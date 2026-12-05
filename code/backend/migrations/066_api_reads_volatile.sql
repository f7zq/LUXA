-- 066: twenty more api functions were declared STABLE while every call writes (each one runs app.rate_limit, or
-- calls something that does). PostgREST runs a STABLE function in a read-only transaction, so through the real API
-- they all answered 405 / 25006 "cannot execute INSERT in a read-only transaction": the bot chat could not read its
-- config or history, the certificates page, the support page, the teams list, and the whole admin panel.
-- Found on the preview right after the deploy (the first one was the public profile, fixed in 065). The same cause
-- as 055 and 065; only the volatility changes, no body is touched. The list comes from the live catalogue, walking
-- from every function that writes to everything that calls it.
alter function api.admin_action_log(p_user uuid, p_limit integer) volatile;
alter function api.admin_banned() volatile;
alter function api.admin_bot_answers(p_search text) volatile;
alter function api.admin_bot_settings() volatile;
alter function api.admin_bot_usage(p_days integer) volatile;
alter function api.admin_closures() volatile;
alter function api.admin_find_user(p_q text) volatile;
alter function api.admin_kids_signups() volatile;
alter function api.admin_pay_config() volatile;
alter function api.admin_plans() volatile;
alter function api.admin_points_state(p_user uuid) volatile;
alter function api.admin_reports(p_status text) volatile;
alter function api.admin_user_lookup(p_q text) volatile;
alter function api.bot_config() volatile;
alter function api.bot_history(p_limit integer) volatile;
alter function api.certificates() volatile;
alter function api.my_style() volatile;
alter function api.support_status() volatile;
alter function api.team_trophies(p_team bigint, p_limit integer) volatile;
alter function api.teams_list(p_limit integer) volatile;
