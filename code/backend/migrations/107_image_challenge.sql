-- 107: the image challenge joins the arcade. The drawings ship with the build; the server only needs the row so the game
-- appears in the catalogue, keeps its score and pays its XP like the rest.
insert into app.games(id,title,title_en,category,ord) values ('image_match','تحدي الصور','Image challenge','words',8)
on conflict(id) do update set title=excluded.title, title_en=excluded.title_en, category=excluded.category, ord=excluded.ord;
notify pgrst, 'reload schema';
