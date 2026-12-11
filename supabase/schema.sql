-- プリント仕分け大作戦（仮） スコアランキングテーブル定義
-- 匿名認証（auth.uid()）とニックネームによりユーザーを区別しつつ、RLSで不正改ざんを防止する

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  player_name text not null check (char_length(trim(player_name)) between 1 and 20),
  score integer not null check (score >= 0 and score <= 100000),
  total_sorted integer not null default 0 check (total_sorted >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  max_combo integer not null default 0 check (max_combo >= 0),
  created_at timestamptz not null default now()
);

-- ランキング上位取得用の複合インデックス
create index if not exists idx_scores_ranking
  on public.scores (score desc, created_at asc);

-- ユーザー別戦績参照用インデックス
create index if not exists idx_scores_user_id
  on public.scores (user_id);

-- RLS有効化
alter table public.scores enable row level security;

-- 誰でもオンラインランキングを閲覧可能
create policy "scores_select_public"
  on public.scores
  for select
  to anon, authenticated
  using (true);

-- 認証済みユーザー（匿名認証含む）のみ、自身の user_id かつ妥当な範囲のスコアを登録可能
create policy "scores_insert_own"
  on public.scores
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and char_length(trim(player_name)) between 1 and 20
    and score >= 0
    and score <= 100000
    and total_sorted >= 0
    and correct_count >= 0
    and max_combo >= 0
  );

-- UPDATE / DELETE ポリシーは設けないため、登録済みスコアの改ざん・削除は不可
