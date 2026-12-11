import { useMemo, useState } from "react";
import { calculateAccuracy, calculateRank } from "../domain/judge";
import { loadSavedNickname, submitScore } from "../services/scoreService";
import type { GameResult, ScoreEntry } from "../types/game";
import { Leaderboard } from "./Leaderboard";

interface ResultScreenProps {
  readonly result: GameResult;
  readonly isNewLocalRecord: boolean;
  readonly scores: readonly ScoreEntry[];
  readonly scoresLoading: boolean;
  readonly scoresError: string | null;
  readonly currentUserId: string | null;
  readonly onScoreSubmitted: (entry: ScoreEntry) => void;
  readonly onRetry: () => void;
  readonly onBackTitle: () => void;
}

const RANK_CIRCLE_STYLE = {
  S: "bg-gradient-to-br from-[#d4a017] to-[#f5c542] text-[#3a2300]",
  A: "bg-gradient-to-br from-[#1f7a5c] to-[#2ecc71] text-white",
  B: "bg-gradient-to-br from-[#2980b9] to-[#5dade2] text-white",
  C: "bg-[#7f8c8d] text-white"
} as const;

/** リザルト画面＋オンラインスコア登録コンポーネント */
export function ResultScreen({
  result,
  isNewLocalRecord,
  scores,
  scoresLoading,
  scoresError,
  currentUserId,
  onScoreSubmitted,
  onRetry,
  onBackTitle
}: ResultScreenProps) {
  const { rank, comment } = useMemo(
    () => calculateRank(result.score),
    [result.score]
  );
  const accuracy = useMemo(
    () => calculateAccuracy(result.correctCount, result.totalSorted),
    [result.correctCount, result.totalSorted]
  );
  const pickedMistake = useMemo(() => {
    if (result.mistakesLog.length === 0) return null;
    const idx = Math.floor(Math.random() * result.mistakesLog.length);
    return result.mistakesLog[idx] ?? null;
  }, [result.mistakesLog]);

  const [nickname, setNickname] = useState(() => loadSavedNickname());
  const [submitting, setSubmitting] = useState(false);
  const [submittedEntry, setSubmittedEntry] = useState<ScoreEntry | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || submittedEntry) return;

    setSubmitting(true);
    setSubmitError(null);

    const res = await submitScore(nickname, result);
    setSubmitting(false);

    if (!res.ok || !res.entry) {
      setSubmitError(res.error ?? "スコアの登録に失敗しました。");
      return;
    }

    setSubmittedEntry(res.entry);
    onScoreSubmitted(res.entry);
  };

  return (
    <section className="flex h-full w-full items-center justify-center overflow-y-auto p-4">
      <div className="paper-shadow my-auto w-full max-w-lg rounded-2xl border-2 border-[#e6dccd] bg-[#fffdf9] p-5">
        <div className="mb-3 text-center">
          <div className="text-xs font-extrabold text-[#d94336]">
            タイムアップ！
          </div>
          <h2 className="text-2xl font-black text-[#2b241d]">片付け結果</h2>
        </div>

        {/* ランク＆スコア */}
        <div className="mb-3 flex items-center gap-4 rounded-2xl bg-[#f7f3ec] p-3.5">
          <div
            className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full ${RANK_CIRCLE_STYLE[rank]}`}
          >
            <span className="text-[9px] font-extrabold tracking-widest">
              RANK
            </span>
            <span className="text-3xl font-black leading-none">{rank}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 text-xs font-extrabold text-[#2b241d] sm:text-sm">
              {comment}
            </div>
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-3xl font-black leading-none tabular-nums">
                {result.score.toLocaleString()}
              </span>
              <span className="text-sm font-bold text-[#6b655e]">pt</span>
              {isNewLocalRecord && (
                <span className="rounded-full bg-[#e67e22] px-2 py-0.5 text-[10px] font-black text-white">
                  NEW RECORD!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 戦績4マス */}
        <div className="mb-3 grid grid-cols-4 gap-2">
          <div className="rounded-xl border border-[#e7dfd2] bg-[#faf7f2] p-2 text-center">
            <div className="text-[10px] font-bold text-[#6b655e]">枚数</div>
            <div className="text-sm font-black">{result.totalSorted}枚</div>
          </div>
          <div className="rounded-xl border border-[#e7dfd2] bg-[#faf7f2] p-2 text-center">
            <div className="text-[10px] font-bold text-[#6b655e]">正確率</div>
            <div className="text-sm font-black">{accuracy}%</div>
          </div>
          <div className="rounded-xl border border-[#e7dfd2] bg-[#faf7f2] p-2 text-center">
            <div className="text-[10px] font-bold text-[#6b655e]">
              最大コンボ
            </div>
            <div className="text-sm font-black">{result.maxCombo}</div>
          </div>
          <div className="rounded-xl border border-[#e7dfd2] bg-[#faf7f2] p-2 text-center">
            <div className="text-[10px] font-bold text-[#6b655e]">ミス</div>
            <div className="text-sm font-black">{result.mistakeCount}回</div>
          </div>
        </div>

        {/* やらかしピックアップ */}
        {pickedMistake && (
          <div className="mb-3 rounded-xl border border-[#f5c2be] bg-[#fdecea] px-3 py-2">
            <div className="mb-0.5 text-[11px] font-black text-[#d94336]">
              😱 今日のやらかしピックアップ
            </div>
            <p className="text-xs font-bold leading-snug text-[#5c1c16]">
              {pickedMistake}
            </p>
          </div>
        )}

        {/* オンラインランキング登録フォーム */}
        <div className="mb-3 rounded-2xl border border-[#dce8e2] bg-[#f2faf6] p-3">
          {submittedEntry ? (
            <div className="text-center text-xs font-extrabold text-[#1f7a5c]">
              ✅ 「{submittedEntry.playerName}」でランキングに登録しました！
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <label
                htmlFor="player-name-input"
                className="text-xs font-extrabold text-[#1f7a5c]"
              >
                🏆 ランキングにスコアを登録する（1〜20文字）
              </label>
              <div className="flex gap-2">
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="ニックネームを入力"
                  className="min-w-0 flex-1 rounded-xl border border-[#b7d9c9] bg-white px-3 py-2 text-sm font-bold text-[#2b241d] outline-none focus:border-[#1f7a5c]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="shrink-0 cursor-pointer rounded-xl bg-[#1f7a5c] px-4 py-2 text-sm font-extrabold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "送信中..." : "登録"}
                </button>
              </div>
              {submitError && (
                <p className="text-xs font-bold text-[#c93b2b]">
                  {submitError}
                </p>
              )}
            </form>
          )}
        </div>

        {/* ランキング一覧 */}
        <div className="mb-4">
          <Leaderboard
            scores={scores}
            loading={scoresLoading}
            error={scoresError}
            currentUserId={submittedEntry?.userId ?? currentUserId}
            highlightScoreId={submittedEntry?.id ?? null}
          />
        </div>

        {/* アクションボタン */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 cursor-pointer rounded-xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-4 py-3 text-base font-extrabold text-white shadow-[0_4px_0_#14533e] active:translate-y-0.5"
          >
            もう一度片付ける
          </button>
          <button
            type="button"
            onClick={onBackTitle}
            className="cursor-pointer rounded-xl border-2 border-[#d5cab8] bg-white px-4 py-3 text-sm font-bold text-[#2c2a29] hover:bg-[#f8f4ed]"
          >
            タイトルへ
          </button>
        </div>
      </div>
    </section>
  );
}
