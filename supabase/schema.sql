-- プリント仕分け大作戦！ スコアランキングテーブル定義（v2）
-- 匿名認証（auth.uid()）とニックネームによりユーザーを区別しつつ、RLSと整合性CHECK制約で不正改ざんを防止する

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  player_name text not null check (char_length(trim(player_name)) between 1 and 20),
  score integer not null check (score >= 0 and score <= 100000),
  total_sorted integer not null default 0 check (total_sorted >= 0 and total_sorted <= 300),
  correct_count integer not null default 0 check (correct_count >= 0 and correct_count <= total_sorted),
  max_combo integer not null default 0 check (max_combo >= 0 and max_combo <= correct_count),
  ending_id text check (
    ending_id is null
    or ending_id in (
      'hoarder', 'minimalist', 'blackout', 'hawkeye',
      'shredder', 'explosion', 'perfect', 'standard', 'avalanche'
    )
  ),
  created_at timestamptz not null default now(),
  constraint scores_score_theoretical_max_check check (score <= correct_count * 600)
);

-- ランキング上位取得用の複合インデックス
create index if not exists idx_scores_ranking
  on public.scores (score desc, created_at asc);

-- ユーザー別自己ベスト抽出（DISTINCT ON）用の複合インデックス
create index if not exists idx_scores_user_best
  on public.scores (user_id, score desc, created_at asc);

-- RLS有効化
alter table public.scores enable row level security;

-- 誰でもオンラインランキングを閲覧可能
create policy "scores_select_public"
  on public.scores
  for select
  to anon, authenticated
  using (true);

-- 認証済みユーザー（匿名認証含む）のみ、自身の user_id かつ妥当な整合性範囲のスコアを登録可能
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

-- UPDATE / DELETE ポリシーは設けないため、登録済みスコアの改ざん・削除は不可
