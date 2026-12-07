-- ============================================================================
--  Scratch Simulator 3D — таблица лидеров (Postgres / Supabase)
--  Запуск: Supabase Studio → SQL Editor → вставить и Run.
--  (или через CLI: скопировать в supabase/migrations/NNN_leaderboard.sql
--   и выполнить `supabase db push`)
--
--  Правила игры, которые здесь защищаются:
--    * один игрок = одна строка (ключ — имя в нижнем регистре), в таблице
--      живёт ЛУЧШИЙ результат;
--    * читает любой (публичный anon-ключ), пишет тоже любой, НО только через
--      функцию scores_submit(): она проверяет имя, границы очков и
--      правдоподобность. Прямых INSERT/UPDATE для anon нет;
--    * имя и очки приходят от клиента, так что это защита от мусора и
--      случайных чисел, а не от целеустремлённого читера: аккаунтов в игре нет.
-- ============================================================================

create table if not exists public.scores (
  player_key   text        primary key,           -- lower(btrim(player))
  player       text        not null,              -- как игрок сам написал
  score        bigint      not null check (score >= 0 and score <= 100000000),
  play_seconds integer     not null default 0 check (play_seconds >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists scores_score_idx on public.scores (score desc, updated_at asc);

alter table public.scores enable row level security;

-- Чтение открыто: таблица лидеров публичная.
drop policy if exists "scores read" on public.scores;
create policy "scores read" on public.scores
  for select to anon, authenticated using (true);
-- Намеренно НЕТ политик insert/update/delete: запись только через RPC.

-- ---------------------------------------------------------------------------
--  scores_top(p_limit) — первые N строк, ранг считается по очкам.
--  Ранг через rank(): одинаковые очки получают одинаковое место.
-- ---------------------------------------------------------------------------
create or replace function public.scores_top(p_limit integer default 25)
returns table (player text, score bigint, play_seconds integer, rank bigint)
language sql stable security definer set search_path = public as $$
  select s.player,
         s.score,
         s.play_seconds,
         rank() over (order by s.score desc, s.updated_at asc) as rank
    from public.scores s
   order by s.score desc, s.updated_at asc
   limit greatest(1, least(coalesce(p_limit, 25), 100));
$$;

-- ---------------------------------------------------------------------------
--  scores_best(p_player) — личный рекорд одного имени: значение, время и место.
--  Нужен клиенту, чтобы сравнивать очки не с пустым локальным кэшем, а с тем,
--  что уже лежит в базе: рекорд, выбитый на компьютере, на телефоне не должен
--  выглядеть как «рекорда нет». Пустой ответ = строки нет, это не ошибка.
--  Если функцию не перезалить, игра честно прочитает строку напрямую через
--  PostgREST (select открыт политикой RLS) — со старой схемой всё работает,
--  просто вторым запросом.
--  Колонки таблицы здесь квалифицированы (s. / t.): OUT-колонки player/score/
--  rank — они же переменные, голый score дал бы 42702 ambiguous.
-- ---------------------------------------------------------------------------
create or replace function public.scores_best(p_player text)
returns table (player text, score bigint, play_seconds integer, rank bigint)
language sql stable security definer set search_path = public as $$
  select s.player,
         s.score,
         s.play_seconds,
         (select count(*) + 1 from public.scores t where t.score > s.score) as rank
    from public.scores s
   where s.player_key = lower(btrim(coalesce(p_player, '')))
   limit 1;
$$;

-- ---------------------------------------------------------------------------
--  scores_submit(p_player, p_score, p_seconds) — единственная дверь на запись.
--  Возвращает итоговую строку игрока и его место: (player, score, rank).
--  Старый рекорд никогда не ухудшается: если прислали меньше, строка просто
--  остаётся как есть — повторные отправки безопасны.
-- ---------------------------------------------------------------------------
create or replace function public.scores_submit(
  p_player text, p_score bigint, p_seconds integer)
returns table (player text, score bigint, rank bigint)
language plpgsql security definer set search_path = public as $$
declare
  nm text := btrim(coalesce(p_player, ''));
  k  text := lower(btrim(coalesce(p_player, '')));
  sc bigint := coalesce(p_score, 0);
  sec integer := coalesce(p_seconds, 0);
  rec public.scores%rowtype;
  v_rank bigint;
begin
  -- имя: 2..20 знаков, буквы/цифры/пробел/точка/дефис/подчёркивание.
  -- Класс — POSIX ARE: [:alpha:] / [:digit:] (в UTF-8 базе это и кириллица).
  -- \p{L} и \p{N} Postgres НЕ понимает вообще — ни в [...], ни снаружи:
  -- при выполнении вся функция падает с 2201B «invalid escape \ sequence».
  if char_length(nm) < 2 or char_length(nm) > 20 then
    raise exception 'bad name: length %', char_length(nm);
  end if;
  if nm !~ '^[[:alpha:][:digit:] ._-]+$' then
    raise exception 'bad name: chars';
  end if;

  -- очки: разумные границы игры. Верхняя планка с большим запасом: за 12 секунд
  -- «Ювелира» (x500) честный игрок снимает десятки тысяч, а 20 млн — это уже
  -- явный мусор. Аккаунтов в игре нет, поэтому это граница от мусора, а не
  -- античит: он отсекает 1e9 и «nan», но не хот-ключевика.
  if sc < 50 or sc > 20000000 then
    raise exception 'bad score: %', sc;
  end if;
  if sec < 0 or sec > 86400 then
    raise exception 'bad seconds: %', sec;
  end if;
  -- за три секунды даже в идеале не набрать 5000: короткая сессия с огромным
  -- счётом — признак мусорной заявки
  if sc > 5000 and sec < 3 then
    raise exception 'implausible: % очков за % с', sc, sec;
  end if;

  insert into public.scores as s (player_key, player, score, play_seconds)
  values (k, nm, sc, sec)
  on conflict (player_key) do update
     set score        = excluded.score,
         player       = excluded.player,
         play_seconds = greatest(s.play_seconds, excluded.play_seconds),
         updated_at   = now()
   where excluded.score > s.score
  returning * into rec;

  if rec is null then
    select * into rec from public.scores t where t.player_key = k;
  end if;

  -- ТАБЛИЦУ здесь обязательно квалифицировать: у функции OUT-колонки называются
  -- player/score/rank, и в plpgsql они же — переменные. Голый `where score > ...`
  -- даёт 42702 «column reference "score" is ambiguous» и вся заявка падает.
  select count(*) + 1 into v_rank from public.scores t where t.score > rec.score;
  return query select rec.player, rec.score, v_rank;
end;
$$;

-- ---------------------------------------------------------------------------
--  settings — служебные флаги, которые надо переключать БЕЗ пересборки страницы.
--
--  Зачем это здесь, а не в переменных GitHub: страница статическая, и переменная
--  Actions до неё не доезжает — её читает только раннер в момент сборки. Флаг,
--  который игра обязана видеть в момент нажатия клавиш, может лежать только в
--  хранилище, доступном браузеру. Supabase уже подключён (адрес и anon-ключ
--  зашиты в страницу), поэтому флагом служит одна строка этой же базы:
--  переключение = один клик в Supabase Studio (или `update … set value = true`).
--
--  `cheat_enabled` — чит-панель на cheat.html. Игра читает её В МОМЕНТ набора
--  c-h-e-a-t (cheatPress в src/js/js5_loop.js), поэтому смена строки видна на
--  уже открытой странице, без перезагрузки и без нового релиза.
--
--  Анониму доступен ТОЛЬКО select: флаг не секрет (он ничего не даёт сам по
--  себе — право на панель зашито в страницу), но переключить его из браузера
--  нельзя. Меняет флаг тот, у кого есть доступ в Studio: service_role обходит RLS.
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  id         text        primary key,           -- 'cheat_enabled'
  value      boolean     not null,
  note       text,                              -- для чего флаг (в таблице их несколько)
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

drop policy if exists "settings read" on public.settings;
create policy "settings read" on public.settings
  for select to anon, authenticated using (true);
-- Политик insert/update/delete намеренно нет — как и у scores.

-- Строка заводится выключенной и НЕ перезаписывается при повторном запуске
-- схемы: иначе перезаливка схемы тайком включала бы чит.
insert into public.settings (id, value, note) values
  ('cheat_enabled', false, 'чит-панель на cheat.html; читается при каждом наборе c-h-e-a-t')
on conflict (id) do nothing;

grant select on public.settings to anon, authenticated;
revoke insert, update, delete on public.settings from anon, authenticated;

grant execute on function public.scores_top(integer)    to anon, authenticated;
grant execute on function public.scores_best(text)     to anon, authenticated;
grant execute on function public.scores_submit(text, bigint, integer) to anon, authenticated;
revoke insert, update, delete on public.scores from anon, authenticated;
-- Право SELECT на таблицу даём ЯВНО. Политика RLS выше только фильтрует строки,
-- она не выдаёт права на таблицу: без этого GRANT прямой запрос PostgREST
-- (запасной путь клиента, когда RPC scores_best ещё не залита) отвечает
-- 401 / 42501 «permission denied for table scores». Чтение публичное, а запись
-- по-прежнему только через scores_submit(): INSERT/UPDATE/DELETE отозваны выше.
grant select on public.scores to anon, authenticated;
