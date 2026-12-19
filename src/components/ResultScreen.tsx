import { motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ENDING_CATALOG, evaluateEnding } from "../domain/ending";
import { calculateAccuracy, calculateRank } from "../domain/judge";
import { buildTwitterIntentUrl, determinePlayerTitle } from "../domain/share";
import { downloadOrShareResultCard } from "../domain/shareCard";
import {
  incrementPlayCount,
  recordDiscoveredEnding
} from "../services/progressService";
import {
  loadOnlineBestScore,
  loadSavedNickname,
  submitScore
} from "../services/scoreService";
import type {
  EndingId,
  EndingInfo,
  GameResult,
  ScoreEntry,
  UserRankSummary
} from "../types/game";
import { EndingBackdrop } from "./EndingBackdrop";
import { EndingCollectionModal } from "./EndingCollectionModal";
import { EndingOverlay } from "./EndingOverlay";
import { Leaderboard } from "./Leaderboard";

interface ResultScreenProps {
  readonly result: GameResult;
  readonly localHighscore: number;
  readonly isNewLocalRecord: boolean;
  readonly scores: readonly ScoreEntry[];
  readonly totalPlayers: number;
  readonly myRank: UserRankSummary | null;
  readonly scoresLoading: boolean;
  readonly scoresError: string | null;
  readonly currentUserId: string | null;
  readonly onScoreSubmitted: (entry: ScoreEntry) => void;
  readonly onRetry: () => void;
  readonly onBackTitle: () => void;
}

const RANK_CIRCLE_STYLE = {
  S: "bg-gradient-to-br from-[#d4a017] to-[#f5c542] text-[#3a2300] ring-4 ring-[#f5c542]/40",
  A: "bg-gradient-to-br from-[#1f7a5c] to-[#2ecc71] text-white ring-4 ring-[#2ecc71]/30",
  B: "bg-gradient-to-br from-[#2980b9] to-[#5dade2] text-white ring-4 ring-[#5dade2]/30",
  C: "bg-[#7f8c8d] text-white ring-4 ring-[#7f8c8d]/25"
} as const;

/** リザルト画面（片付け報告書カード＋SNS共有＋種明かし＋オンラインランキング登録） */
export function ResultScreen({
  result,
  localHighscore,
  isNewLocalRecord,
  scores,
  totalPlayers,
  myRank,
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
  const titleInfo = useMemo(() => determinePlayerTitle(result), [result]);
  const accuracy = useMemo(
    () => calculateAccuracy(result.correctCount, result.totalSorted),
    [result.correctCount, result.totalSorted]
  );
  const pickedMistake = useMemo(() => {
    if (result.mistakes.length > 0) {
      const idx = Math.floor(Math.random() * result.mistakes.length);
      return result.mistakes[idx]?.missMsg ?? null;
    }
    if (result.mistakesLog.length === 0) return null;
    const idx = Math.floor(Math.random() * result.mistakesLog.length);
    return result.mistakesLog[idx] ?? null;
  }, [result.mistakes, result.mistakesLog]);

  const ending = useMemo(() => evaluateEnding(result), [result]);
  const [endingProgress] = useState<{
    readonly isNew: boolean;
    readonly discovered: readonly EndingId[];
  }>(() => recordDiscoveredEnding(ending.id));
  const [playCount] = useState<number>(() => incrementPlayCount());
  const [playingOverlayEnding, setPlayingOverlayEnding] =
    useState<EndingInfo | null>(ending);
  const [collectionOpen, setCollectionOpen] = useState(false);

  // リザルト表示時の高速スコアロールアップ演出
  const [displayScore, setDisplayScore] = useState(0);
  const [rankStamped, setRankStamped] = useState(false);

  useEffect(() => {
    if (playingOverlayEnding !== null) return;
    setRankStamped(false);
    const target = result.score;
    if (target <= 0) {
      setDisplayScore(0);
      setRankStamped(true);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const duration = 680;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(target * eased));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setRankStamped(true);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playingOverlayEnding, result.score]);

  const handleCloseOverlay = useCallback(() => {
    setPlayingOverlayEnding(null);
  }, []);

  const twitterIntentUrl = useMemo(
    () =>
      buildTwitterIntentUrl(
        result,
        pickedMistake,
        ending,
        endingProgress.discovered.length
      ),
    [result, pickedMistake, ending, endingProgress.discovered.length]
  );

  const reportDateLabel = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  }, []);

  const [nickname, setNickname] = useState(() => loadSavedNickname());
  const [submitting, setSubmitting] = useState(false);
  const [submittedEntry, setSubmittedEntry] = useState<ScoreEntry | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [mistakesOpen, setMistakesOpen] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const [imageStatusMsg, setImageStatusMsg] = useState<string | null>(null);

  // オンライン登録済みの自己ベスト（未登録時は null）
  const [cachedOnlineBest] = useState<number | null>(() => loadOnlineBestScore());
  const registeredBestScore =
    myRank?.entry.score !== undefined ? myRank.entry.score : cachedOnlineBest;
  // 初回（未登録）または登録済み自己ベスト更新時のみ登録フォームを表示する
  const isFirstOnlineRegistration = registeredBestScore === null;
  const isNewOnlineRecord =
    registeredBestScore !== null && result.score > registeredBestScore;
  const shouldShowSubmitForm =
    result.score > 0 && (isFirstOnlineRegistration || isNewOnlineRecord);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || submittedEntry) return;

    setSubmitting(true);
    setSubmitError(null);

    const res = await submitScore(nickname, result, ending.id);
    setSubmitting(false);

    if (!res.ok || !res.entry) {
      setSubmitError(res.error ?? "スコアの登録に失敗しました。");
      return;
    }

    setSubmittedEntry(res.entry);
    onScoreSubmitted(res.entry);
  };

  const handleSaveCardImage = async () => {
    if (savingImage) return;
    setSavingImage(true);
    setImageStatusMsg(null);
    try {
      const displayName =
        submittedEntry?.playerName ??
        (nickname.trim().length > 0 ? nickname.trim() : undefined);
      const outcome = await downloadOrShareResultCard(
        result,
        pickedMistake,
        displayName,
        ending,
        endingProgress.discovered.length
      );
      if (outcome === "shared") {
        setImageStatusMsg("報告書カードを共有しました！");
      } else if (outcome === "downloaded") {
        setImageStatusMsg("報告書カード（PNG）を保存しました！");
      }
    } catch {
      setImageStatusMsg("画像の保存に失敗しました。");
    } finally {
      setSavingImage(false);
    }
  };

  return (
    <section className="relative flex h-full w-full items-start justify-center overflow-y-auto p-3 sm:items-center sm:p-4">
      {/* エンディング連動の生きている背景（アンビエント演出） */}
      <EndingBackdrop endingId={ending.id} />

      {/* 終了直後（または図鑑再生時）のショートアニメーション */}
      {playingOverlayEnding && (
        <EndingOverlay
          ending={playingOverlayEnding}
          isNew={
            playingOverlayEnding.id === ending.id && endingProgress.isNew
          }
          discoveredCount={endingProgress.discovered.length}
          totalCount={ENDING_CATALOG.length}
          onComplete={handleCloseOverlay}
        />
      )}

      {/* 発見済みエンディング図鑑モーダル */}
      {collectionOpen && (
        <EndingCollectionModal
          discovered={endingProgress.discovered}
          currentEndingId={ending.id}
          onReplayEnding={(selected) => {
            setCollectionOpen(false);
            setPlayingOverlayEnding(selected);
          }}
          onClose={() => setCollectionOpen(false)}
        />
      )}

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="paper-shadow relative z-10 my-auto w-full max-w-lg rounded-2xl border-2 border-[#e6dccd] bg-[#fffdf9]/95 p-4 backdrop-blur-xs sm:p-5"
      >
        {/* =======================================================
            D-1: 1枚完結「片付け報告書」カード
            ======================================================= */}
        <div className="mb-3 overflow-hidden rounded-2xl border-2 border-[#dfd4c3] bg-[#fffcf5] shadow-sm">
          {/* 報告書ヘッダー帯 */}
          <div className="flex items-center justify-between bg-[#1f7a5c] px-3.5 py-1.5 text-white">
            <span className="text-[11px] font-black tracking-wider">
              📋 片付け報告書
            </span>
            <span className="text-[10px] font-bold text-[#d8f3e5]">
              タイムアップ！ / {reportDateLabel}
            </span>
          </div>

          <div className="p-3.5">
            {/* マルチエンディング結末バナー＋図鑑ボタン */}
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#e5d9c5] bg-gradient-to-r from-[#2b241d] to-[#3f352b] px-3 py-2 text-white">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {endingProgress.isNew && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-[#2b241d]">
                      NEW!
                    </span>
                  )}
                  <span className="text-[10px] font-bold text-amber-200">
                    今回の結末
                  </span>
                </div>
                <div className="truncate text-sm font-black">
                  {ending.icon} {ending.name}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-white/80">
                  {ending.aftermath}
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <button
                  type="button"
                  onClick={() => setCollectionOpen(true)}
                  className="cursor-pointer rounded-lg bg-white/15 px-2.5 py-1 text-[10px] font-black text-white transition hover:bg-white/25"
                >
                  📖 図鑑 {endingProgress.discovered.length}/{ENDING_CATALOG.length}
                </button>
                <button
                  type="button"
                  onClick={() => setPlayingOverlayEnding(ending)}
                  className="cursor-pointer rounded-lg bg-amber-400/20 px-2.5 py-1 text-[10px] font-black text-amber-200 transition hover:bg-amber-400/35"
                >
                  ▶ 演出再生
                </button>
              </div>
            </div>

            {/* 称号リボン */}
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#2b241d] px-2.5 py-0.5 text-[10px] font-black tracking-wider text-[#ffd166]">
                {titleInfo.badge}
              </span>
              <h2 className="text-base font-black text-[#2b241d] sm:text-lg">
                「{titleInfo.title}」
              </h2>
            </div>

            {/* ランク＆スコア */}
            <div className="mb-3 flex items-center gap-3.5 rounded-xl bg-[#f7f3ec] p-3">
              <motion.div
                initial={{ scale: 0.65, rotate: -10 }}
                animate={
                  rankStamped
                    ? { scale: 1, rotate: 0 }
                    : { scale: 0.78, rotate: -6 }
                }
                transition={{ type: "spring", stiffness: 420, damping: 16 }}
                className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full ${RANK_CIRCLE_STYLE[rank]}`}
              >
                <span className="text-[9px] font-extrabold tracking-widest">
                  RANK
                </span>
                <span className="text-3xl font-black leading-none">{rank}</span>
              </motion.div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 text-xs font-extrabold text-[#3c342c] sm:text-sm">
                  {comment}
                </div>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span className="text-3xl font-black leading-none tabular-nums text-[#2b241d]">
                    {displayScore.toLocaleString()}
                  </span>
                  <span className="text-sm font-bold text-[#6b655e]">pt</span>
                  {isNewLocalRecord && (
                    <span className="rounded-full bg-[#e67e22] px-2 py-0.5 text-[10px] font-black text-white">
                      NEW RECORD!
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-extrabold text-[#6b655e]">
                  <span>
                    🏆 自己ベスト：
                    <strong className="tabular-nums text-[#2b241d]">
                      {Math.max(localHighscore, result.score).toLocaleString()}
                    </strong>
                    pt
                  </span>
                  {myRank && (
                    <span className="rounded-full bg-[#e6f4ee] px-2 py-0.5 text-[10px] font-black text-[#1f7a5c]">
                      全体 {myRank.rank}位 / {myRank.totalPlayers}人（上位{myRank.topPercent}%）
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 戦績4マス */}
            <div className="mb-2.5 grid grid-cols-4 gap-1.5 sm:gap-2">
              <div className="rounded-xl border border-[#e7dfd2] bg-white p-2 text-center">
                <div className="text-[10px] font-bold text-[#6b655e]">枚数</div>
                <div className="text-sm font-black tabular-nums">
                  {result.totalSorted}枚
                </div>
              </div>
              <div className="rounded-xl border border-[#e7dfd2] bg-white p-2 text-center">
                <div className="text-[10px] font-bold text-[#6b655e]">
                  正確率
                </div>
                <div className="text-sm font-black tabular-nums">
                  {accuracy}%
                </div>
              </div>
              <div className="rounded-xl border border-[#e7dfd2] bg-white p-2 text-center">
                <div className="text-[10px] font-bold text-[#6b655e]">
                  最大コンボ
                </div>
                <div className="text-sm font-black tabular-nums">
                  {result.maxCombo}
                </div>
              </div>
              <div className="rounded-xl border border-[#e7dfd2] bg-white p-2 text-center">
                <div className="text-[10px] font-bold text-[#6b655e]">
                  見破り / ミス
                </div>
                <div className="text-sm font-black tabular-nums">
                  {result.trickyCorrectCount} / {result.mistakeCount}
                </div>
              </div>
            </div>

            {/* 今日のやらかし or ノーミス賞賛 */}
            {pickedMistake ? (
              <div className="rounded-xl border border-[#f5c2be] bg-[#fdecea] px-3 py-2">
                <div className="mb-0.5 text-[11px] font-black text-[#d94336]">
                  😱 今日のやらかしピックアップ
                </div>
                <p className="text-xs font-bold leading-snug text-[#5c1c16]">
                  {pickedMistake}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#b7dfc9] bg-[#eef8f3] px-3 py-2">
                <div className="mb-0.5 text-[11px] font-black text-[#1f7a5c]">
                  ✨ ノーミス達成！
                </div>
                <p className="text-xs font-bold leading-snug text-[#18523e]">
                  {result.totalSorted > 0
                    ? `1枚の間違いもなく全${result.totalSorted}枚を完璧に仕分け切りました！`
                    : "まずはプリントを左右にスワイプして仕分けてみよう！"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* =======================================================
            ファーストビュー完結：即リトライ ＋ SNS共有（X / PNG保存）
            ======================================================= */}
        <div className="mb-2.5 flex gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 cursor-pointer rounded-xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-4 py-3 text-sm font-black text-white shadow-[0_4px_0_#14533e] transition hover:brightness-105 active:translate-y-0.5 sm:text-base"
          >
            🔄 もう1回片付ける（{playCount + 1}回目の大掃除へ）
          </button>
          <button
            type="button"
            onClick={onBackTitle}
            className="shrink-0 cursor-pointer rounded-xl border-2 border-[#d5cab8] bg-white px-3.5 py-3 text-xs font-extrabold text-[#2c2a29] hover:bg-[#f8f4ed]"
          >
            表紙へ
          </button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          <a
            href={twitterIntentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#14171a] px-3 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-[#2b3036] active:scale-[0.99] sm:text-sm"
          >
            <span aria-hidden="true">𝕏</span>
            <span>結果をポスト</span>
          </a>
          <button
            type="button"
            onClick={() => void handleSaveCardImage()}
            disabled={savingImage}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#d8cbb8] bg-[#faf5ec] px-3 py-2.5 text-xs font-black text-[#2b241d] shadow-xs transition hover:bg-[#f2e9da] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            <span aria-hidden="true">🖼️</span>
            <span>{savingImage ? "生成中..." : "画像を保存"}</span>
          </button>
        </div>
        {imageStatusMsg && (
          <p className="mb-2.5 text-center text-[11px] font-bold text-[#1f7a5c]">
            {imageStatusMsg}
          </p>
        )}

        {/* =======================================================
            D-4: ミスの種明かしアコーディオン
            ======================================================= */}
        {result.mistakes.length > 0 && (
          <div className="mb-3 overflow-hidden rounded-xl border border-[#ebd7d5] bg-[#fff9f8]">
            <button
              type="button"
              onClick={() => setMistakesOpen((prev) => !prev)}
              aria-expanded={mistakesOpen}
              className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-black text-[#8f2419] transition hover:bg-[#fdecea]/70"
            >
              <span>
                🔍 ミスの種明かしを見る（{result.mistakes.length}件）
              </span>
              <span className="text-[11px]">{mistakesOpen ? "▲ 閉じる" : "▼ 開く"}</span>
            </button>
            {mistakesOpen && (
              <ul className="divide-y divide-[#f2dedd] border-t border-[#f2dedd] px-3 py-1">
                {result.mistakes.map((m, idx) => (
                  <li key={`${m.printId}-${idx}`} className="py-2 text-xs">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black text-white ${
                          m.answer === "keep" ? "bg-[#1f7a5c]" : "bg-[#c93b2b]"
                        }`}
                      >
                        正解：{m.answer === "keep" ? "必要（残す）" : "不要（捨てる）"}
                      </span>
                      <span className="font-extrabold text-[#2b241d]">
                        {m.title}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium leading-relaxed text-[#5c3a36]">
                      {m.missMsg}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* =======================================================
            オンラインランキング登録エリア（初回＆自己ベスト更新時のみフォーム表示）
            ======================================================= */}
        <div className="mb-3 rounded-2xl border border-[#dce8e2] bg-[#f2faf6] p-3">
          {submittedEntry ? (
            <div className="text-center">
              <div className="text-xs font-extrabold text-[#1f7a5c]">
                ✅ 「{submittedEntry.playerName}」でランキングに登録しました！
              </div>
              {myRank && (
                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-0.5 text-[11px] font-black text-[#18523e] shadow-2xs">
                  <span>
                    🏆 現在 {myRank.rank}位 / {myRank.totalPlayers}人中
                  </span>
                  <span className="text-[#1f7a5c]">（上位{myRank.topPercent}%）</span>
                </div>
              )}
            </div>
          ) : shouldShowSubmitForm ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <label
                htmlFor="player-name-input"
                className="text-xs font-extrabold text-[#1f7a5c]"
              >
                {isNewOnlineRecord
                  ? "🎉 自己ベスト更新！オンラインランキングを更新しよう"
                  : "🏆 初回スコアをオンラインランキングに登録する（空欄でもOK）"}
              </label>
              <div className="flex gap-2">
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="ニックネーム（空欄なら 片付け人#XXX）"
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
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#2d5a47]">
              <span>
                {registeredBestScore !== null
                  ? `🏆 登録済みベスト：${registeredBestScore.toLocaleString()}pt`
                  : "📄 スコアを獲得するとランキングに登録できます"}
              </span>
              {registeredBestScore !== null && result.score <= registeredBestScore && (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-black text-[#1f7a5c]">
                  あと {(registeredBestScore - result.score + 1).toLocaleString()}pt で記録更新！
                </span>
              )}
            </div>
          )}
        </div>

        {/* ランキング一覧 */}
        <div>
          <Leaderboard
            scores={scores}
            totalPlayers={totalPlayers}
            myRank={myRank}
            loading={scoresLoading}
            error={scoresError}
            currentUserId={submittedEntry?.userId ?? currentUserId}
            highlightScoreId={submittedEntry?.id ?? null}
          />
        </div>
      </motion.div>
    </section>
  );
}
