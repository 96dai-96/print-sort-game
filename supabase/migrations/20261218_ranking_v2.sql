-- =========================================================================
-- プリント仕分け大作戦！ ランキング仕様 v2 マイグレーション
-- 1. 到達エンディング保存用カラム（ending_id）追加
-- 2. 不正スコア・矛盾データ防止の CHECK 制約 ＆ RLS ポリシー強化
-- 3. 1人1レコード（自己ベスト）高速集計用の複合インデックス追加
-- 4. 1人1ベスト TOP N 取得 / 全体順位・相対評価算出用 RPC（SECURITY INVOKER）
-- =========================================================================

-- 1. ending_id カラム追加（既存レコードは NULL 許容）
alter table public.scores
  add column if not exists ending_id text;

-- 2. 不正スコア・整合性チェック制約の追加（冪等に再定義）
alter table public.scores
  drop constraint if exists scores_correct_lte_total_check,
  drop constraint if exists scores_combo_lte_correct_check,
  drop constraint if exists scores_total_sorted_max_check,
  drop constraint if exists scores_score_theoretical_max_check,
  drop constraint if exists scores_ending_id_valid_check;

alter table public.scores
  add constraint scores_correct_lte_total_check
    check (correct_count <= total_sorted),
  add constraint scores_combo_lte_correct_check
    check (max_combo <= correct_count),
  add constraint scores_total_sorted_max_check
    check (total_sorted <= 300),
  add constraint scores_score_theoretical_max_check
    check (score <= correct_count * 600),
  add constraint scores_ending_id_valid_check
    check (
      ending_id is null
      or ending_id in (
        'hoarder', 'minimalist', 'blackout', 'hawkeye',
        'shredder', 'explosion', 'perfect', 'standard', 'avalanche'
      )
    );

-- 3. RLS INSERT ポリシーを最新の整合性ルールへ更新
drop policy if exists "scores_insert_own" on public.scores;

create policy "scores_insert_own"
  on public.scores
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and char_length(trim(player_name)) between 1 and 20
    and score >= 0
    and score <= 100000
    and total_sorted between 0 and 300
    and correct_count between 0 and total_sorted
    and max_combo between 0 and correct_count
    and score <= correct_count * 600
    and (
      ending_id is null
      or ending_id in (
        'hoarder', 'minimalist', 'blackout', 'hawkeye',
        'shredder', 'explosion', 'perfect', 'standard', 'avalanche'
      )
    )
  );

-- 4. ユーザーごとの自己ベスト抽出（DISTINCT ON）を高速化する複合インデックス
create index if not exists idx_scores_user_best
  on public.scores (user_id, score desc, created_at asc);

-- 5. 1人1レコード（自己ベストのみ）TOP N 取得 RPC（SECURITY INVOKER で RLS を遵守）
create or replace function public.get_leaderboard_top(p_limit integer default 10)
returns table (
  id bigint,
  user_id uuid,
  player_name text,
  score integer,
  total_sorted integer,
  correct_count integer,
  max_combo integer,
  ending_id text,
  created_at timestamptz,
  rank_num bigint,
  total_players bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with best_per_user as (
    select distinct on (s.user_id)
      s.id,
      s.user_id,
      s.player_name,
      s.score,
      s.total_sorted,
      s.correct_count,
      s.max_combo,
      s.ending_id,
      s.created_at
    from public.scores s
    order by s.user_id, s.score desc, s.created_at asc
  ),
  ranked as (
    select
      b.*,
      row_number() over (order by b.score desc, b.created_at asc) as rank_num,
      count(*) over () as total_players
    from best_per_user b
  )
  select
    r.id,
    r.user_id,
    r.player_name,
    r.score,
    r.total_sorted,
    r.correct_count,
    r.max_combo,
    r.ending_id,
    r.created_at,
    r.rank_num,
    r.total_players
  from ranked r
  order by r.rank_num asc
  limit greatest(1, least(coalesce(p_limit, 10), 100));
$$;

-- 6. 指定ユーザーの全体順位・上位%・TOP 10 までのスコア差を取得する RPC（SECURITY INVOKER）
create or replace function public.get_user_rank_summary(p_user_id uuid)
returns table (
  id bigint,
  user_id uuid,
  player_name text,
  score integer,
  total_sorted integer,
  correct_count integer,
  max_combo integer,
  ending_id text,
  created_at timestamptz,
  rank_num bigint,
  total_players bigint,
  top10_threshold integer
)
language sql
stable
security invoker
set search_path = public
as $$
  with best_per_user as (
    select distinct on (s.user_id)
      s.id,
      s.user_id,
      s.player_name,
      s.score,
      s.total_sorted,
      s.correct_count,
      s.max_combo,
      s.ending_id,
      s.created_at
    from public.scores s
    order by s.user_id, s.score desc, s.created_at asc
  ),
  ranked as (
    select
      b.*,
      row_number() over (order by b.score desc, b.created_at asc) as rank_num,
      count(*) over () as total_players
    from best_per_user b
  ),
  top10_cut as (
    select r.score as threshold_score
    from ranked r
    where r.rank_num = 10
    limit 1
  )
  select
    r.id,
    r.user_id,
    r.player_name,
    r.score,
    r.total_sorted,
    r.correct_count,
    r.max_combo,
    r.ending_id,
    r.created_at,
    r.rank_num,
    r.total_players,
    (select threshold_score from top10_cut) as top10_threshold
  from ranked r
  where r.user_id = p_user_id
  limit 1;
$$;

grant execute on function public.get_leaderboard_top(integer) to anon, authenticated;
grant execute on function public.get_user_rank_summary(uuid) to anon, authenticated;
