-- 157: make all ten solo arcade entries directly useful for English learning.
-- Existing IDs are retained so previous scores and weekly league history remain intact.
update app.games
set title='سباق المفردات', title_en='Vocabulary sprint', category='words', ord=2
where id='math_sprint';

update app.games
set title='ترتيب الجمل', title_en='Sentence builder', category='quiz', ord=5
where id='pattern';

update app.games set title='تحدي الحروف' where id='bus_complete';
update app.games set title='طابق الكلمة' where id='word_match';

insert into app.games(id,title,title_en,category,ord,free,min_level) values
  ('definition_match','اختر الكلمة من تعريفها','Definition match','quiz',9,true,0),
  ('listen_pick','استمع واختر','Listen and choose','quiz',10,true,0)
on conflict(id) do update set
  title=excluded.title, title_en=excluded.title_en, category=excluded.category,
  ord=excluded.ord, free=excluded.free, min_level=excluded.min_level;

notify pgrst, 'reload schema';
