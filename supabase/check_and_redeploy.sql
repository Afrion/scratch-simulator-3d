-- ============================================================================
--  ДИАГНОСТИКА + ПЕРЕЗАЛИВКА — один заход, один ответ.
--
--  Запуск: Supabase Studio → SQL Editor → New query → New → вставить ВЕСЬ файл
--  (не открывать старый запрос из History!) → Run.
--
--  Что делает:
--    1) перезаписывает public.scores_submit исправленной регуляркой;
--    2) тут же читает тело функции из pg_proc и печатает ОДНУ строку ответа.
--
--  Ответ «ОК: регулярка исправлена» — значит всё, рекорды будут уходить.
--  Ответ «ВСЁ ЕЩЁ СЛОМАНО: ...» — значит CREATE OR REPLACE до этой базы не
--  дошёл: проверь, в каком проекте открыт редактор (слева сверху должен быть
--  ykuxalcfspnngxetqxuu) и что Run действительно дал «Success».
--
--  Таблицу и строки файл не трогает.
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
  if char_length(nm) < 2 or char_length(nm) > 20 then
    raise exception 'bad name: length %', char_length(nm);
  end if;
  -- POSIX ARE: внутри [...] точка и дефис пишутся без слэша, дефис — последним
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

-- проверка: ищем в теле функции старый слэш перед точкой или дефисом.
-- ВАЖНО: LIKE есть нельзя — слэш в LIKE это символ экранирования, и '\p'
-- схлопывается в 'p'. Поэтому сравниваем текст тела БЕЗ обратных слэшей.
select case
         when strpos(prosrc, chr(92) || '.') > 0 or strpos(prosrc, chr(92) || '-') > 0
           then 'ВСЁ ЕЩЁ СЛОМАНО: в теле функции остался обратный слэш перед точкой или дефисом'
         when strpos(replace(prosrc, chr(92), ''), '[p{L}p{N} ._-]') > 0
           then 'ОК: регулярка исправлена'
         else 'СТРАННО: паттерна имени в теле нет — посмотри prosrc руками'
       end as itog,
       prosrc
  from pg_proc
 where proname = 'scores_submit'
   and pronamespace = 'public'::regnamespace;

-- что ещё в этой базе может отклонять запись (только чтение)
select 'функции' as что, n.nspname || '.' || p.proname || '(' ||
       pg_get_function_identity_arguments(p.oid) || ')' as что_имеем
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where p.proname like 'scores%'
 union all
select 'ограничение', conname || ' -> ' || pg_get_constraintdef(oid)
  from pg_constraint where conrelid = 'public.scores'::regclass
 union all
select 'триггер', tgname || ' -> ' || pg_get_triggerdef(oid)
  from pg_trigger where tgrelid = 'public.scores'::regclass and not tgisinternal
 union all
select 'политика', polname || ' [' || polcmd || '] using ' ||
       coalesce(pg_get_expr(polqual, polrelid), '-') || ' check ' ||
       coalesce(pg_get_expr(polwithcheck, polrelid), '-')
  from pg_policy where polrelid = 'public.scores'::regclass
 order by 1, 2;

-- принимает ли ЭТА база сами паттерны имени (только чтение).
-- каждый паттерн проверяется в своем блоке, чтобы одна ошибка не обрывала скрипт;
-- результат виден во вкладке Messages (RAISE NOTICE)
do $$
declare pat text;
begin
  foreach pat in array array['^[\p{L}\p{N} _\.\-]+$', '^[\p{L}\p{N} ._-]+$', '^[[:alpha:][:digit:] ._-]+$']
  loop
    begin
      if 'ТЕСТ АГЕНТ' ~ pat then raise notice 'OK (совпало)      %', pat;
      else raise notice 'OK (но не совпало) %', pat; end if;
    exception when others then
      raise notice 'ПЛОХО              % -> %', pat, sqlerrm;
    end;
  end loop;
end $$;
