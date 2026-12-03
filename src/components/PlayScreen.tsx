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
      const dt = (now - lastTime) / 1000;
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

  const timePercent = Math.max(
    0,
    Math.min(100, (timeLeft / GAME_DURATION_SEC) * 100)
  );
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
        <div className="flex flex-col gap-1">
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
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#e6dfd4]">
            <div
              style={{ width: `${timePercent}%` }}
              className={`h-full rounded-full transition-[width] duration-75 ${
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

      {/* コンボ・フィーバー帯 */}
      <div className="flex min-h-[28px] items-center justify-center gap-2">
        {combo >= 2 && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#2b241d] px-3 py-0.5 text-xs font-extrabold text-white">
            <span>{combo} COMBO</span>
            <span className="rounded-full bg-[#e69d24] px-1.5 py-0.5 text-[10px] text-[#2b241d]">
              x{getComboMultiplier(combo).toFixed(1)}
            </span>
          </div>
        )}
        {isFever && (
          <div className="rounded-full bg-gradient-to-r from-[#e67e22] via-[#f1c40f] to-[#e67e22] px-3.5 py-0.5 text-xs font-black text-[#2b1d00] shadow-sm">
            ✨ 片付けゾーン突入！ スコア 2倍 ✨
          </div>
        )}
      </div>

      {/* フィードバックトースト */}
      {feedback && (
        <div
          className={`pointer-events-none absolute left-1/2 top-28 z-40 max-w-[90%] -translate-x-1/2 rounded-xl px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg sm:text-sm ${
            feedback.ok
              ? "bg-[#1f7a5c]"
              : "animate-toast-shake bg-[#c93b2b]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* メイン机エリア */}
      <main className="grid min-h-0 flex-1 grid-cols-1 items-center gap-3 md:grid-cols-[128px_1fr_128px]">
        {/* 左：不要ドロップゾーン */}
        <div
          className={`hidden h-56 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-3 text-center transition md:flex ${
            activeTrash
              ? "scale-105 border-[#d94336] bg-[#d94336]/20 text-[#d94336]"
              : "border-[#d94336]/40 bg-[#d94336]/8 text-[#d94336]"
          }`}
        >
          <div className="text-4xl leading-none">🗑️</div>
          <div className="text-lg font-black">不要</div>
          <div className="text-xs font-bold opacity-85">シュレッダー</div>
          <div className="mt-1 rounded bg-white/80 px-2 py-0.5 text-[11px] font-extrabold">
            ← / A
          </div>
        </div>

        {/* 中央：プリントの山 */}
        <div className="relative flex h-full items-center justify-center">
          <div className="pointer-events-none absolute h-[360px] max-h-[88%] w-[300px] max-w-[92%] -translate-x-1.5 translate-y-2 -rotate-3 rounded-md border border-[#d4cbbd] bg-[#ece6da] shadow-md sm:h-[390px] sm:w-[310px]" />
          <div className="pointer-events-none absolute h-[360px] max-h-[88%] w-[300px] max-w-[92%] translate-x-1 translate-y-1 rotate-2 rounded-md border border-[#d4cbbd] bg-[#f3efe6] shadow-md sm:h-[390px] sm:w-[310px]" />

          <div className="relative z-10 h-[360px] max-h-[88%] w-[300px] max-w-[92%] sm:h-[390px] sm:w-[310px]">
            <PrintCard
              key={currentPrint.id}
              item={currentPrint}
              disabled={statsRef.current.finished}
              onChoice={handleChoice}
              onDragDirectionChange={setDragDir}
            />
          </div>
        </div>

        {/* 右：必要ドロップゾーン */}
        <div
          className={`hidden h-56 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-3 text-center transition md:flex ${
            activeKeep
              ? "scale-105 border-[#1f7a5c] bg-[#1f7a5c]/20 text-[#1f7a5c]"
              : "border-[#1f7a5c]/40 bg-[#1f7a5c]/8 text-[#1f7a5c]"
          }`}
        >
          <div className="text-4xl leading-none">📁</div>
          <div className="text-lg font-black">必要</div>
          <div className="text-xs font-bold opacity-85">保管ファイル</div>
          <div className="mt-1 rounded bg-white/80 px-2 py-0.5 text-[11px] font-extrabold">
            → / D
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
