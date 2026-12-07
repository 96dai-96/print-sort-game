import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  evaluateChoice,
  GAME_DURATION_SEC,
  getComboMultiplier
} from "../domain/judge";
import { formatOffsetDate, generateNextPrint } from "../domain/printGenerator";
import { soundEngine } from "../domain/sound";
import type { GameResult, PrintItem, SortChoice } from "../types/game";
import { PrintCard } from "./PrintCard";
import {
  SortedPilesBackdrop,
  type SortedPaperRecord
} from "./SortedPilesBackdrop";

const MAX_VISIBLE_PILE_ITEMS = 30;

interface PlayScreenProps {
  readonly soundEnabled: boolean;
  readonly onToggleSound: () => void;
  readonly onFinish: (result: GameResult) => void;
}

interface FeedbackState {
  readonly text: string;
  readonly ok: boolean;
}

/** プレイ画面コンポーネント（60秒タイムアタック） */
export function PlayScreen({
  soundEnabled,
  onToggleSound,
  onFinish
}: PlayScreenProps) {
  const baseDate = useMemo(() => new Date(), []);
  const todayLabel = useMemo(() => formatOffsetDate(baseDate, 0), [baseDate]);

  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [isFever, setIsFever] = useState(false);
  const [currentPrint, setCurrentPrint] = useState<PrintItem>(() =>
    generateNextPrint(baseDate, 0, null)
  );
  const [dragDir, setDragDir] = useState<SortChoice | null>(null);
  const [flashZone, setFlashZone] = useState<SortChoice | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [trashPile, setTrashPile] = useState<SortedPaperRecord[]>([]);
  const [keepPile, setKeepPile] = useState<SortedPaperRecord[]>([]);
  const [trashTotal, setTrashTotal] = useState(0);
  const [keepTotal, setKeepTotal] = useState(0);

  // 非同期ループやキーボードイベントから最新値を安全に参照するためのRef
  const statsRef = useRef({
    score: 0,
    combo: 0,
    maxCombo: 0,
    totalSorted: 0,
    correctCount: 0,
    mistakeCount: 0,
    mistakesLog: [] as string[],
    timeLeft: GAME_DURATION_SEC,
    finished: false
  });
  const currentPrintRef = useRef<PrintItem>(currentPrint);
  currentPrintRef.current = currentPrint;

  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const finishOnce = useCallback(() => {
    if (statsRef.current.finished) return;
    statsRef.current.finished = true;
    soundEngine.playFinish();
    onFinish({
      score: statsRef.current.score,
      totalSorted: statsRef.current.totalSorted,
      correctCount: statsRef.current.correctCount,
      mistakeCount: statsRef.current.mistakeCount,
      maxCombo: statsRef.current.maxCombo,
      mistakesLog: [...statsRef.current.mistakesLog]
    });
  }, [onFinish]);

  // 60秒カウントダウンループ
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (statsRef.current.finished) return;
      const dt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      statsRef.current.timeLeft = Math.max(0, statsRef.current.timeLeft - dt);
      setTimeLeft(statsRef.current.timeLeft);

      if (statsRef.current.timeLeft <= 0) {
        finishOnce();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current);
    };
  }, [finishOnce]);

  const showFeedback = useCallback((text: string, ok: boolean) => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    setFeedback({ text, ok });
    toastTimerRef.current = window.setTimeout(
      () => setFeedback(null),
      ok ? 750 : 1800
    );
  }, []);

  const handleChoice = useCallback(
    (choice: SortChoice) => {
      if (statsRef.current.finished) return;

      const item = currentPrintRef.current;
      const evaluation = evaluateChoice(choice, item, statsRef.current.combo);

      // ドロップゾーンを一瞬ハイライト
      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current);
      }
      setFlashZone(choice);
      flashTimerRef.current = window.setTimeout(() => setFlashZone(null), 160);

      // 背景の仕分け済みプリント山へ追加
      if (choice === "trash") {
        const record: SortedPaperRecord = {
          id: `${item.id}-trash`,
          side: "trash",
          theme: item.theme,
          size: item.size,
          title: item.title,
          rotation: Math.round((Math.random() * 52 - 26) * 10) / 10,
          offsetX: Math.round(Math.random() * 28 - 10)
        };
        setTrashTotal((c) => c + 1);
        setTrashPile((prev) =>
          [...prev, record].slice(-MAX_VISIBLE_PILE_ITEMS)
        );
      } else {
        const record: SortedPaperRecord = {
          id: `${item.id}-keep`,
          side: "keep",
          theme: item.theme,
          size: item.size,
          title: item.title,
          rotation: Math.round((Math.random() * 8 - 4) * 10) / 10,
          offsetX: Math.round(Math.random() * 8 - 4)
        };
        setKeepTotal((c) => c + 1);
        setKeepPile((prev) => [...prev, record].slice(-MAX_VISIBLE_PILE_ITEMS));
      }

      statsRef.current.totalSorted += 1;

      if (evaluation.isCorrect) {
        statsRef.current.correctCount += 1;
        statsRef.current.combo = evaluation.nextCombo;
        if (evaluation.nextCombo > statsRef.current.maxCombo) {
          statsRef.current.maxCombo = evaluation.nextCombo;
        }
        statsRef.current.score += evaluation.gainedScore;

        if (evaluation.justEnteredFever) {
          soundEngine.playFever();
        } else {
          soundEngine.playCorrect(evaluation.nextCombo);
        }

        if (evaluation.feedbackMessage) {
          showFeedback(evaluation.feedbackMessage, true);
        }
      } else {
        statsRef.current.mistakeCount += 1;
        statsRef.current.combo = 0;
        statsRef.current.timeLeft = Math.max(
          0,
          statsRef.current.timeLeft - evaluation.timePenaltySec
        );
        statsRef.current.mistakesLog.push(item.missMsg);

        soundEngine.playWrong();
        if (evaluation.feedbackMessage) {
          showFeedback(evaluation.feedbackMessage, false);
        }
      }

      setScore(statsRef.current.score);
      setCombo(statsRef.current.combo);
      setIsFever(evaluation.isFever);
      setTimeLeft(statsRef.current.timeLeft);

      if (statsRef.current.timeLeft <= 0) {
        finishOnce();
        return;
      }

      const nextItem = generateNextPrint(
        baseDate,
        statsRef.current.totalSorted,
        item.title
      );
      setCurrentPrint(nextItem);
    },
    [baseDate, finishOnce, showFeedback]
  );

  // キーボード操作（←/A で不要、→/D で必要）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        handleChoice("trash");
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        handleChoice("keep");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleChoice]);

  const timeRatio = Math.max(0, Math.min(1, timeLeft / GAME_DURATION_SEC));
  const isDanger = timeLeft <= 10.0;
  const activeTrash = dragDir === "trash" || flashZone === "trash";
  const activeKeep = dragDir === "keep" || flashZone === "keep";

  return (
    <section
      className={`relative flex h-full w-full flex-col justify-between gap-2 p-3 sm:p-4 transition-colors duration-300 ${
        isFever ? "desk-fever-bg" : ""
      }`}
    >
      {/* 上部HUD */}
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-[#e0d5c3] bg-[#fffdf8]/95 px-3 py-2 shadow-sm">
        {/* 日めくりカレンダー */}
        <div
          className="min-w-[82px] overflow-hidden rounded-lg border-2 border-[#c93b2b] bg-white text-center shadow-xs sm:min-w-[94px]"
          title="期限判定の基準になる今日の日付"
        >
          <div className="bg-[#c93b2b] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white">
            今日の日付
          </div>
          <div className="px-1.5 py-1 text-sm font-black text-[#2b241d] sm:text-base">
            {todayLabel}
          </div>
        </div>

        {/* 残り時間バー */}
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-baseline justify-center gap-1">
            <span className="text-xs font-bold text-[#6b655e]">残り</span>
            <span
              className={`text-xl font-black tabular-nums sm:text-2xl ${
                isDanger ? "animate-pulse text-[#d94336]" : "text-[#2c2a29]"
              }`}
            >
              {timeLeft.toFixed(1)}
            </span>
            <span className="text-xs font-bold text-[#6b655e]">秒</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e6dfd4]">
            <div
              style={{ transform: `scaleX(${timeRatio})` }}
              className={`h-full w-full origin-left rounded-full ${
                isDanger
                  ? "bg-gradient-to-r from-[#d94336] to-[#f07167]"
                  : "bg-gradient-to-r from-[#27ae60] to-[#52c480]"
              }`}
            />
          </div>
        </div>

        {/* スコア＆サウンド */}
        <div className="flex items-center gap-2">
          <div className="min-w-[68px] text-right">
            <div className="text-[10px] font-extrabold tracking-widest text-[#6b655e]">
              SCORE
            </div>
            <div className="text-xl font-black leading-none tabular-nums sm:text-2xl">
              {score.toLocaleString()}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="サウンド切替"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#d7cbb8] bg-white text-sm"
          >
            {soundEnabled ? "🔊" : "🔇"}
          </button>
        </div>
      </header>

      {/* フィードバックトースト */}
      {feedback && (
        <div
          className={`pointer-events-none absolute left-1/2 top-24 z-40 max-w-[90%] -translate-x-1/2 rounded-xl px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg sm:text-sm ${
            feedback.ok
              ? "bg-[#1f7a5c]"
              : "animate-toast-shake bg-[#c93b2b]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* メイン木目テーブルエリア（厚みエッジ＋床への落ち影で立体的な机を表現） */}
      <main
        className={`wood-table-surface relative mb-1.5 flex min-h-0 flex-1 flex-col items-center justify-end overflow-hidden rounded-2xl px-2 pb-2.5 pt-2 transition-all duration-300 ${
          isFever ? "wood-table-fever" : ""
        }`}
      >
        {/* コンボ・フィーバー帯（テーブル上中央のオーバーレイにして縦スペースを確保） */}
        <div className="pointer-events-none absolute left-1/2 top-2 z-30 flex -translate-x-1/2 flex-col items-center gap-1">
          {combo >= 2 && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#2b241d]/95 px-3 py-0.5 text-xs font-extrabold text-white shadow-sm">
              <span>{combo} COMBO</span>
              <span className="rounded-full bg-[#e69d24] px-1.5 py-0.5 text-[10px] text-[#2b241d]">
                x{getComboMultiplier(combo).toFixed(1)}
              </span>
            </div>
          )}
          {isFever && (
            <div className="whitespace-nowrap rounded-full bg-gradient-to-r from-[#e67e22] via-[#f1c40f] to-[#e67e22] px-3 py-0.5 text-[11px] font-black text-[#2b1d00] shadow-sm">
              ✨ 片付けゾーン！ スコア2倍 ✨
            </div>
          )}
        </div>

        {/* 背景：テーブル奥側の3Dプリント紙束＋上部の「不要」「必要」紙札 */}
        <SortedPilesBackdrop
          trashPile={trashPile}
          keepPile={keepPile}
          trashTotal={trashTotal}
          keepTotal={keepTotal}
          activeTrash={activeTrash}
          activeKeep={activeKeep}
        />

        {/* 中央手前（下側）：仕分け対象のプリント山（奥の紙札・紙束が見えるよう下寄せ＆適度なサイズ感） */}
        <div className="relative z-10 flex w-full items-end justify-center pb-0.5 pt-20 sm:pt-24">
          <div className="pointer-events-none absolute bottom-1 h-[250px] w-[275px] max-w-[86%] -translate-x-2 -rotate-2 rounded-[4px] border border-[#cfc5b5] bg-[#ebe4d6] shadow-md sm:h-[285px] sm:w-[295px]" />
          <div className="pointer-events-none absolute bottom-2 h-[245px] w-[280px] max-w-[88%] translate-x-1.5 rotate-1 rounded-[4px] border border-[#cfc5b5] bg-[#f4efe5] shadow-md sm:h-[280px] sm:w-[300px]" />

          <div className="relative z-10 flex w-full origin-bottom scale-[0.92] items-end justify-center sm:scale-[0.96]">
            <PrintCard
              key={currentPrint.id}
              item={currentPrint}
              disabled={statsRef.current.finished}
              onChoice={handleChoice}
              onDragDirectionChange={setDragDir}
            />
          </div>
        </div>
      </main>

      {/* 下部アクションボタン */}
      <footer className="grid grid-cols-2 gap-3 pb-1">
        <button
          type="button"
          onClick={() => handleChoice("trash")}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#e55347] to-[#c93b2b] px-3 py-3.5 text-base font-black text-white shadow-[0_4px_0_#94261a] active:translate-y-0.5"
        >
          <span>←</span>
          <span>捨てる（不要）</span>
        </button>
        <button
          type="button"
          onClick={() => handleChoice("keep")}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-3 py-3.5 text-base font-black text-white shadow-[0_4px_0_#14533e] active:translate-y-0.5"
        >
          <span>残す（必要）</span>
          <span>→</span>
        </button>
      </footer>
    </section>
  );
}
