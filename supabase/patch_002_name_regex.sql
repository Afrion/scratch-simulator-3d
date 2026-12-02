-- ============================================================================
--  Патч 002 — чинит scores_submit, который не давал записывать рекорды.
--
--  Симптом: POST {url}/rest/v1/rpc/scores_submit отвечает
--     400 {"code":"2201B","message":"invalid regular expression:
--          invalid escape \ sequence"}
--  и ошибка появляется ДО проверки очков — то есть в базе висит функция со
--  старой регуляркой '^[\p{L}\p{N} _\.\-]+$'. Postgres ждёт POSIX ARE: внутри
--  [...] экраны \. и \- невалидны, и из-за них не выполняется вся функция.
--
--  Запуск: Supabase Studio → SQL Editor → New query → вставить весь файл → Run.
--  Ожидаемый ответ: «Success. No rows returned». Таблица и строки не трогаются.
--
--  Как убедиться, что функция обновилась (второй запрос в том же окне):
--     select prosrc from pg_proc where proname = 'scores_submit';
--  в выводе должна быть строка:  if nm !~ '^[\p{L}\p{N} ._-]+$' then
--  (без слэшей перед точкой и дефисом).
-- ============================================================================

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
  -- Класс символов — POSIX ARE: точка и дефис без слэша, дефис последним.
  if char_length(nm) < 2 or char_length(nm) > 20 then
    raise exception 'bad name: length %', char_length(nm);
  end if;
  if nm !~ '^[\p{L}\p{N} ._-]+$' then
    raise exception 'bad name: chars';
  end if;

  if sc < 50 or sc > 20000000 then
    raise exception 'bad score: %', sc;
  end if;
  if sec < 0 or sec > 86400 then
    raise exception 'bad seconds: %', sec;
  end if;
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
    select * into rec from public.scores where player_key = k;
  end if;

  select count(*) + 1 into v_rank from public.scores where score > rec.score;
  return query select rec.player, rec.score, v_rank;
end;
$$;

grant execute on function public.scores_top(integer)    to anon, authenticated;
grant execute on function public.scores_submit(text, bigint, integer) to anon, authenticated;
revoke insert, update, delete on public.scores from anon, authenticated;
