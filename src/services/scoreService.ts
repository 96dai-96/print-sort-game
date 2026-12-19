import { ENDING_CATALOG } from "../domain/ending";
import { MAX_SCORE_VALUE, resolvePlayerName } from "../domain/judge";
import { supabase } from "../lib/supabase";
import type {
  EndingId,
  GameResult,
  LeaderboardSummary,
  ScoreEntry,
  UserRankSummary
} from "../types/game";

const NICKNAME_STORAGE_KEY = "print_sort_player_name_v1";
const LOCAL_HIGHSCORE_KEY = "print_sort_local_highscore_v1";
const ONLINE_BEST_SCORE_KEY = "print_sort_online_best_score_v1";

const VALID_ENDING_IDS = new Set<string>(ENDING_CATALOG.map((e) => e.id));

function parseEndingId(raw: string | null | undefined): EndingId | null {
  if (!raw || !VALID_ENDING_IDS.has(raw)) return null;
  return raw as EndingId;
}

/** 上位何%かを 1〜100 の整数で算出する */
export function calculateTopPercent(rank: number, totalPlayers: number): number {
  if (totalPlayers <= 0 || rank <= 0) return 100;
  return Math.max(1, Math.min(100, Math.ceil((rank / totalPlayers) * 100)));
}

/** ISO日時文字列を「今日 / 昨日 / M/D」のコンパクト表記に整形する */
export function formatScoreDateLabel(
  isoString: string,
  now: Date = new Date()
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return "今日";
  if (diffDays === 1) return "昨日";
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** ローカル保存済みのニックネームを取得する */
export function loadSavedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** ニックネームをローカルに記憶する */
export function saveNickname(name: string): void {
  try {
    localStorage.setItem(NICKNAME_STORAGE_KEY, name);
  } catch {
    // プライベートモード等で利用不可の場合は無視
  }
}

/** ローカル保存済みのハイスコアを取得する */
export function loadLocalHighscore(): number {
  try {
    return Number(localStorage.getItem(LOCAL_HIGHSCORE_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** ローカルハイスコアを更新する */
export function saveLocalHighscore(score: number): void {
  try {
    localStorage.setItem(LOCAL_HIGHSCORE_KEY, String(score));
  } catch {
    // 保存不可時は無視
  }
}

/** オンライン登録済みの自己ベスト（未登録時は null）を取得する */
export function loadOnlineBestScore(): number | null {
  try {
    const raw = localStorage.getItem(ONLINE_BEST_SCORE_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

/** オンライン登録済みの自己ベストを保存する */
export function saveOnlineBestScore(score: number): void {
  try {
    const prev = loadOnlineBestScore();
    if (prev === null || score > prev) {
      localStorage.setItem(ONLINE_BEST_SCORE_KEY, String(score));
    }
  } catch {
    // 保存不可時は無視
  }
}

/**
 * 匿名認証セッションを確保し、現在の user_id（UUID）を返す
 * 既にセッションがある場合は既存の user_id を維持する
 */
export async function ensureAnonymousSession(): Promise<{
  readonly userId: string | null;
  readonly error?: string;
}> {
  if (!supabase) {
    return {
      userId: null,
      error: "Supabase の環境変数が設定されていません。"
    };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.user.id) {
    return { userId: sessionData.session.user.id };
  }

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    if (error.message.toLowerCase().includes("anonymous")) {
      return {
        userId: null,
        error:
          "Supabase で匿名認証（Anonymous Sign-Ins）が無効になっています。管理画面の Authentication > Providers から有効化してください。"
      };
    }
    return { userId: null, error: `認証エラー: ${error.message}` };
  }

  return { userId: data.user?.id ?? null };
}

/**
 * 複数レコードから「1人1自己ベスト（score DESC, created_at ASC）」に集約して順位付き配列を返す
 * （マイグレーション適用前のクライアント側フォールバック＆単体テスト用）
 */
export function aggregateBestScoresPerUser(
  entries: readonly ScoreEntry[],
  limit = 10,
  currentUserId: string | null = null
): LeaderboardSummary {
  const sortedAll = [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.createdAt.localeCompare(b.createdAt);
  });

  const bestMap = new Map<string, ScoreEntry>();
  for (const item of sortedAll) {
    if (!bestMap.has(item.userId)) {
      bestMap.set(item.userId, item);
    }
  }

  const rankedBest = Array.from(bestMap.values());
  const totalPlayers = rankedBest.length;
  const topScores = rankedBest.slice(0, limit);

  let myRank: UserRankSummary | null = null;
  if (currentUserId) {
    const idx = rankedBest.findIndex((e) => e.userId === currentUserId);
    if (idx >= 0) {
      const myEntry = rankedBest[idx]!;
      const rank = idx + 1;
      const tenth = rankedBest[limit - 1];
      const pointsToTop10 =
        rank > limit && tenth ? Math.max(1, tenth.score - myEntry.score + 1) : null;
      myRank = {
        rank,
        totalPlayers,
        topPercent: calculateTopPercent(rank, totalPlayers),
        pointsToTop10,
        entry: myEntry
      };
    }
  }

  return {
    scores: topScores,
    totalPlayers,
    myRank
  };
}

/**
 * 1人1自己ベストのオンラインランキング TOP N と、自分の全体順位サマリーを取得する
 * （DBに v2 RPC が適用済みなら高速RPCを使用、未適用環境では自動でクライアント集計へフォールバック）
 */
export async function fetchLeaderboardSummary(
  limit = 10,
  currentUserId: string | null = null
): Promise<LeaderboardSummary & { readonly error?: string }> {
  if (!supabase) {
    return {
      scores: [],
      totalPlayers: 0,
      myRank: null,
      error: "オフラインモード（Supabase 未接続）"
    };
  }

  // 1. まず v2 RPC（get_leaderboard_top / get_user_rank_summary）を試行
  const [topRpc, myRankRpc] = await Promise.all([
    supabase.rpc("get_leaderboard_top", { p_limit: limit }),
    currentUserId
      ? supabase.rpc("get_user_rank_summary", { p_user_id: currentUserId })
      : Promise.resolve({ data: null, error: null })
  ]);

  if (!topRpc.error && Array.isArray(topRpc.data)) {
    const scores: ScoreEntry[] = topRpc.data.map((row) => ({
      id: row.id,
      userId: row.user_id,
      playerName: row.player_name,
      score: row.score,
      totalSorted: row.total_sorted,
      correctCount: row.correct_count,
      maxCombo: row.max_combo,
      endingId: parseEndingId(row.ending_id),
      createdAt: row.created_at
    }));

    const totalPlayers = Number(topRpc.data[0]?.total_players ?? scores.length);

    let myRank: UserRankSummary | null = null;
    if (
      myRankRpc &&
      !myRankRpc.error &&
      Array.isArray(myRankRpc.data) &&
      myRankRpc.data[0]
    ) {
      const r = myRankRpc.data[0];
      const rank = Number(r.rank_num);
      const total = Number(r.total_players);
      const pointsToTop10 =
        rank > limit && typeof r.top10_threshold === "number"
          ? Math.max(1, r.top10_threshold - r.score + 1)
          : null;
      const entry: ScoreEntry = {
        id: r.id,
        userId: r.user_id,
        playerName: r.player_name,
        score: r.score,
        totalSorted: r.total_sorted,
        correctCount: r.correct_count,
        maxCombo: r.max_combo,
        endingId: parseEndingId(r.ending_id),
        createdAt: r.created_at
      };
      myRank = {
        rank,
        totalPlayers: total,
        topPercent: calculateTopPercent(rank, total),
        pointsToTop10,
        entry
      };
      saveOnlineBestScore(entry.score);
    }

    return { scores, totalPlayers, myRank };
  }

  // 2. RPC 未適用時のフォールバック：scores テーブルから取得してクライアント側で1人1ベスト集計
  const { data, error } = await supabase
    .from("scores")
    .select(
      "id, user_id, player_name, score, total_sorted, correct_count, max_combo, created_at"
    )
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) {
    return {
      scores: [],
      totalPlayers: 0,
      myRank: null,
      error: `ランキングの取得に失敗しました: ${error.message}`
    };
  }

  const allEntries: ScoreEntry[] = (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    playerName: row.player_name,
    score: row.score,
    totalSorted: row.total_sorted,
    correctCount: row.correct_count,
    maxCombo: row.max_combo,
    endingId: null,
    createdAt: row.created_at
  }));

  const summary = aggregateBestScoresPerUser(allEntries, limit, currentUserId);
  if (summary.myRank) {
    saveOnlineBestScore(summary.myRank.entry.score);
  }
  return summary;
}

/** 後方互換用：オンラインランキング（TOP N）のみを取得する */
export async function fetchTopScores(limit = 10): Promise<{
  readonly scores: readonly ScoreEntry[];
  readonly error?: string;
}> {
  const res = await fetchLeaderboardSummary(limit, null);
  return { scores: res.scores, error: res.error };
}

/** スコアを匿名認証ユーザーのレコードとして Supabase に登録する */
export async function submitScore(
  rawPlayerName: string,
  result: GameResult,
  endingId?: EndingId | null
): Promise<{
  readonly ok: boolean;
  readonly entry?: ScoreEntry;
  readonly error?: string;
}> {
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase が未設定のためオンライン登録できません。"
    };
  }

  const nameCheck = resolvePlayerName(rawPlayerName);
  if (!nameCheck.valid) {
    return { ok: false, error: nameCheck.error };
  }

  const clampedScore = Math.max(
    0,
    Math.min(MAX_SCORE_VALUE, Math.round(result.score))
  );

  const authResult = await ensureAnonymousSession();
  if (!authResult.userId) {
    return {
      ok: false,
      error: authResult.error ?? "匿名ユーザーセッションの作成に失敗しました。"
    };
  }

  // ending_id カラム付きで INSERT を試行（未適用DBなら ending_id なしで自動フォールバック）
  let insertRes = await supabase
    .from("scores")
    .insert({
      user_id: authResult.userId,
      player_name: nameCheck.name,
      score: clampedScore,
      total_sorted: result.totalSorted,
      correct_count: result.correctCount,
      max_combo: result.maxCombo,
      ending_id: endingId ?? null
    })
    .select(
      "id, user_id, player_name, score, total_sorted, correct_count, max_combo, ending_id, created_at"
    )
    .single();

  if (
    insertRes.error &&
    insertRes.error.message.toLowerCase().includes("ending_id")
  ) {
    const fallbackRes = await supabase
      .from("scores")
      .insert({
        user_id: authResult.userId,
        player_name: nameCheck.name,
        score: clampedScore,
        total_sorted: result.totalSorted,
        correct_count: result.correctCount,
        max_combo: result.maxCombo
      })
      .select(
        "id, user_id, player_name, score, total_sorted, correct_count, max_combo, created_at"
      )
      .single();

    if (fallbackRes.error || !fallbackRes.data) {
      return {
        ok: false,
        error: `スコア登録に失敗しました: ${fallbackRes.error?.message ?? "不明なエラー"}`
      };
    }

    if (!nameCheck.isAutoGenerated) {
      saveNickname(nameCheck.name);
    }
    saveOnlineBestScore(fallbackRes.data.score);

    return {
      ok: true,
      entry: {
        id: fallbackRes.data.id,
        userId: fallbackRes.data.user_id,
        playerName: fallbackRes.data.player_name,
        score: fallbackRes.data.score,
        totalSorted: fallbackRes.data.total_sorted,
        correctCount: fallbackRes.data.correct_count,
        maxCombo: fallbackRes.data.max_combo,
        endingId: endingId ?? null,
        createdAt: fallbackRes.data.created_at
      }
    };
  }

  if (insertRes.error || !insertRes.data) {
    return {
      ok: false,
      error: `スコア登録に失敗しました: ${insertRes.error?.message ?? "不明なエラー"}`
    };
  }

  if (!nameCheck.isAutoGenerated) {
    saveNickname(nameCheck.name);
  }
  saveOnlineBestScore(insertRes.data.score);

  return {
    ok: true,
    entry: {
      id: insertRes.data.id,
      userId: insertRes.data.user_id,
      playerName: insertRes.data.player_name,
      score: insertRes.data.score,
      totalSorted: insertRes.data.total_sorted,
      correctCount: insertRes.data.correct_count,
      maxCombo: insertRes.data.max_combo,
      endingId: parseEndingId(insertRes.data.ending_id),
      createdAt: insertRes.data.created_at
    }
  };
}
