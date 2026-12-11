import { MAX_SCORE_VALUE, validatePlayerName } from "../domain/judge";
import { supabase } from "../lib/supabase";
import type { GameResult, ScoreEntry } from "../types/game";

const NICKNAME_STORAGE_KEY = "print_sort_player_name_v1";
const LOCAL_HIGHSCORE_KEY = "print_sort_local_highscore_v1";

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
    // 管理画面で匿名サインインが無効な場合の分かりやすいメッセージ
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

/** オンラインランキング（TOP 10）を取得する */
export async function fetchTopScores(limit = 10): Promise<{
  readonly scores: ScoreEntry[];
  readonly error?: string;
}> {
  if (!supabase) {
    return {
      scores: [],
      error: "オフラインモード（Supabase 未接続）"
    };
  }

  const { data, error } = await supabase
    .from("scores")
    .select(
      "id, user_id, player_name, score, total_sorted, correct_count, max_combo, created_at"
    )
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    return {
      scores: [],
      error: `ランキングの取得に失敗しました: ${error.message}`
    };
  }

  const scores: ScoreEntry[] = (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    playerName: row.player_name,
    score: row.score,
    totalSorted: row.total_sorted,
    correctCount: row.correct_count,
    maxCombo: row.max_combo,
    createdAt: row.created_at
  }));

  return { scores };
}

/** スコアを匿名認証ユーザーのレコードとして Supabase に登録する */
export async function submitScore(
  rawPlayerName: string,
  result: GameResult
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

  const nameCheck = validatePlayerName(rawPlayerName);
  if (!nameCheck.valid) {
    return { ok: false, error: nameCheck.error };
  }

  const clampedScore = Math.max(0, Math.min(MAX_SCORE_VALUE, Math.round(result.score)));

  const authResult = await ensureAnonymousSession();
  if (!authResult.userId) {
    return {
      ok: false,
      error: authResult.error ?? "匿名ユーザーセッションの作成に失敗しました。"
    };
  }

  const { data, error } = await supabase
    .from("scores")
    .insert({
      user_id: authResult.userId,
      player_name: nameCheck.trimmed,
      score: clampedScore,
      total_sorted: result.totalSorted,
      correct_count: result.correctCount,
      max_combo: result.maxCombo
    })
    .select(
      "id, user_id, player_name, score, total_sorted, correct_count, max_combo, created_at"
    )
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: `スコア登録に失敗しました: ${error?.message ?? "不明なエラー"}`
    };
  }

  saveNickname(nameCheck.trimmed);

  return {
    ok: true,
    entry: {
      id: data.id,
      userId: data.user_id,
      playerName: data.player_name,
      score: data.score,
      totalSorted: data.total_sorted,
      correctCount: data.correct_count,
      maxCombo: data.max_combo,
      createdAt: data.created_at
    }
  };
}
