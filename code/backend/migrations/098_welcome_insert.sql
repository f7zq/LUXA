-- 098: registration writes the profile row already completed, so an update-only welcome trigger would never fire for a
-- new member. The trigger now covers both paths and still sends exactly one message per member.
create or replace function app.welcome_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if coalesce(new.completed,false) and (tg_op = 'INSERT' or not coalesce(old.completed,false)) then
    -- app.notify skips the caller himself, and here the caller is the new member, so the welcome is written directly.
    insert into app.notifications(user_id,kind,body,ref) values(new.id,'system','أهلًا بيك في LUXA. ابدأ من مركز التدريب وحدد هدفك اليومي.','start');
  end if;
  return null;
end $$;

drop trigger if exists welcome_member_t on app.profiles;
create trigger welcome_member_t after insert or update on app.profiles for each row execute function app.welcome_member();
notify pgrst, 'reload schema';
