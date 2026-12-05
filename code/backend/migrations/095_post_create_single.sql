-- 095: adding the repost argument created a second api.post_create instead of replacing the old one. Two overloads of the
-- same entry point is exactly the duplication the rebuild forbids, and a browser calling the old one would silently lose
-- the repost. The old three-argument version goes; the four-argument one keeps its defaults.
drop function if exists api.post_create(text, text[], integer);
notify pgrst, 'reload schema';
