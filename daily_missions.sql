-- ภารกิจประจำวัน รวม 1,500 เพชร รีเซ็ตเที่ยงคืนเวลาไทย
-- รันทั้งไฟล์ใน Supabase SQL Editor (รันซ้ำได้)
begin;

create table if not exists public.missions (
  id text primary key, title text not null, kind text not null, target int not null, gems int not null, sort int not null);
create table if not exists public.mission_events (
  id uuid primary key, player_id uuid not null, kind text not null, day date not null);
create index if not exists mission_events_lookup on public.mission_events(player_id, day, kind);
create table if not exists public.mission_claims (
  player_id uuid not null, day date not null, mission_id text not null, primary key (player_id, day, mission_id));
alter table public.missions enable row level security;
alter table public.mission_events enable row level security;
alter table public.mission_claims enable row level security;

-- แก้จำนวนเพชรหรือจำนวนครั้งได้ตรงนี้ แล้วรันไฟล์ใหม่
insert into public.missions(id,title,kind,target,gems,sort) values
  ('login','เข้าเกมประจำวัน','login',1,150,1),
  ('story','ชนะด่านเนื้อเรื่อง 3 ครั้ง','story',3,300,2),
  ('event','ชนะด่านอีเวนท์ 1 ครั้ง','event',1,250,3),
  ('pvp_play','เล่น PvP 3 ตา','pvp_play',3,250,4),
  ('pvp_win','ชนะ PvP 1 ตา','pvp_win',1,250,5),
  ('summon','สุ่มกาชา 1 ครั้ง','summon',1,100,6),
  ('all','ทำครบทุกภารกิจ','all',6,200,7)
on conflict (id) do update set title=excluded.title, kind=excluded.kind, target=excluded.target, gems=excluded.gems, sort=excluded.sort;

create or replace function public.mission_progress(u uuid, k text)
 returns int language plpgsql stable security definer set search_path to 'public'
as $function$
declare d date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if k='login' then return 1; end if;
  if k='summon' then
    return (select count(*) from pull_history where player_id=u and at >= (d::timestamp at time zone 'Asia/Bangkok'));
  end if;
  if k='all' then
    return (select count(*) from missions m where m.kind<>'all' and mission_progress(u,m.kind)>=m.target);
  end if;
  return (select count(*) from mission_events where player_id=u and day=d and kind=k);
end $function$;

-- เครื่องผู้เล่นแจ้งผลการเล่น (p_id กันนับซ้ำเวลาส่งใหม่)
create or replace function public.report_mission(p_id uuid, p_kind text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare u uuid := auth.uid(); d date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if u is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  if p_id is null or p_kind is null or p_kind not in ('story','event','pvp_play','pvp_win') then raise exception 'คำขอไม่ถูกต้อง'; end if;
  if mission_progress(u,p_kind) >= (select max(target) from missions where kind=p_kind) then return; end if;
  insert into mission_events(id,player_id,kind,day) values(p_id,u,p_kind,d) on conflict do nothing;
end $function$;

create or replace function public.get_missions()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare u uuid := auth.uid(); d date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if u is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id',m.id,'title',m.title,'gems',m.gems,'target',m.target,
      'progress',least(mission_progress(u,m.kind),m.target),
      'claimed',exists(select 1 from mission_claims c where c.player_id=u and c.day=d and c.mission_id=m.id)
    ) order by m.sort) from missions m),'[]');
end $function$;

create or replace function public.claim_mission(p_mission text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare u uuid := auth.uid(); d date := (now() at time zone 'Asia/Bangkok')::date; m missions; bal int;
begin
  if u is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  select * into m from missions where id=p_mission;
  if not found then raise exception 'ไม่พบภารกิจ'; end if;
  if mission_progress(u,m.kind) < m.target then raise exception 'ภารกิจยังไม่สำเร็จ'; end if;
  insert into mission_claims(player_id,day,mission_id) values(u,d,m.id) on conflict do nothing;
  if not found then raise exception 'รับรางวัลข้อนี้ไปแล้ววันนี้'; end if;
  update players set gems=gems+m.gems where id=u returning gems into bal;
  if not found then raise exception 'ไม่พบผู้เล่น'; end if;
  return jsonb_build_object('gems',bal,'added',m.gems);
end $function$;

revoke execute on function public.mission_progress(uuid,text) from public, anon, authenticated;
revoke execute on function public.report_mission(uuid,text), public.get_missions(), public.claim_mission(text) from public, anon;
grant execute on function public.report_mission(uuid,text), public.get_missions(), public.claim_mission(text) to authenticated;

commit;
