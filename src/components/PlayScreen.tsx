import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  evaluateChoice,
  FEVER_COMBO_THRESHOLD,
  FEVER_DURATION_SEC,
  FEVER_TIME_BONUS_SEC,
  GAME_DURATION_SEC,
  getComboMultiplier,
  MIN_INPUT_INTERVAL_MS,
  MISS_INPUT_LOCK_MS,
  MISS_PENALTY_SEC
} from "../domain/judge";
import {
  type DifficultyPhase,
  generateNextPrint,
  getDifficultyPhase
} from "../domain/printGenerator";
import { soundEngine } from "../domain/sound";
import type {
  GameResult,
  MistakeRecord,
  PrintItem,
  SortChoice
} from "../types/game";
import {
  CoverPrintCard,
  type CoverExitDirection
} from "./CoverPrintCard";
import {
  DeskEffectsCanvas,
  type DeskEffectEvent
} from "./DeskEffectsCanvas";
import { PrintCard } from "./PrintCard";
import {
  SortedPilesBackdrop,
  type SortBackdropEvent,
  type SortedPaperRecord
} from "./SortedPilesBackdrop";

const MAX_VISIBLE_PILE_ITEMS = 30;

interface PlayScreenProps {
  readonly autoStart: boolean;
  readonly localHighscore: number;
  readonly soundEnabled: boolean;
  readonly onToggleSound: () => void;
  readonly onOpenLeaderboard: () => void;
  readonly onFinish: (result: GameResult) => void;
}

interface FeedbackState {
  readonly text: string;
  readonly ok: boolean;
}

interface FloatingScore {
  readonly id: number;
  readonly text: string;
  readonly fever: boolean;
}

interface FlyingCard {
  readonly id: number;
  readonly item: PrintItem;
  readonly side: SortChoice;
}

interface TrickyBadgeState {
  readonly id: number;
  readonly text: string;
  readonly isSubtle: boolean;
}

/**
 * 起動直後の「表紙プリント待機」から「60秒プレイ」までを
 * 1枚の机の上でシームレスに繋ぐゲーム画面コンポーネント
 */
export function PlayScreen({
  autoStart,
  localHighscore,
  soundEnabled,
  onToggleSound,
  onOpenLeaderboard,
  onFinish
}: PlayScreenProps) {
  const baseDate = useMemo(() => new Date(), []);
  const calendarInfo = useMemo(() => {
    const weekdays = ["日", "月", "火", "水", "木", "金", "土"] as const;
    const dayIdx = baseDate.getDay();
    return {
      year: baseDate.getFullYear(),
      month: baseDate.getMonth() + 1,
      day: baseDate.getDate(),
      weekday: weekdays[dayIdx] ?? "月",
      isSunday: dayIdx === 0,
      isSaturday: dayIdx === 6
    };
  }, [baseDate]);

  const [phase, setPhase] = useState<"ready" | "playing">(
    autoStart ? "playing" : "ready"
  );
  const [coverExitDir, setCoverExitDir] = useState<CoverExitDirection | null>(
    null
  );
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [displayScore, setDisplayScore] = useState(0);
  const displayScoreRef = useRef(0);
  const [combo, setCombo] = useState(0);
  const [feverGauge, setFeverGauge] = useState(0);
  const [isFever, setIsFever] = useState(false);
  const [feverTimeLeft, setFeverTimeLeft] = useState(0);
  const [inputLocked, setInputLocked] = useState(false);
  const [initialPair] = useState<{
    readonly first: PrintItem;
    readonly second: PrintItem;
  }>(() => {
    const first = generateNextPrint(baseDate, 0, null, Math.random, 0);
    const second = generateNextPrint(baseDate, 1, [first.title], Math.random, 0);
    return { first, second };
  });
  const [currentPrint, setCurrentPrint] = useState<PrintItem>(initialPair.first);
  const [nextPrint, setNextPrint] = useState<PrintItem>(initialPair.second);
  const recentTitlesRef = useRef<string[]>([
    initialPair.first.title,
    initialPair.second.title
  ]);
  const [dragDir, setDragDir] = useState<SortChoice | null>(null);
  const [flashZone, setFlashZone] = useState<SortChoice | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [trashPile, setTrashPile] = useState<SortedPaperRecord[]>([]);
  const [keepPile, setKeepPile] = useState<SortedPaperRecord[]>([]);
  const [trashTotal, setTrashTotal] = useState(0);
  const [keepTotal, setKeepTotal] = useState(0);

  // Juice演出用の状態
  const [missEffectId, setMissEffectId] = useState<number | null>(null);
  const [timeBonusEffectId, setTimeBonusEffectId] = useState<number | null>(
    null
  );
  const [missFlash, setMissFlash] = useState(false);
  const [floatingScore, setFloatingScore] = useState<FloatingScore | null>(null);
  const [trickyBadge, setTrickyBadge] = useState<TrickyBadgeState | null>(null);
  const [flyingCards, setFlyingCards] = useState<readonly FlyingCard[]>([]);
  const [lastSortEvent, setLastSortEvent] = useState<SortBackdropEvent | null>(
    null
  );
  const [deskEffectEvent, setDeskEffectEvent] =
    useState<DeskEffectEvent | null>(null);
  const [phaseBanner, setPhaseBanner] = useState<{
    readonly id: number;
    readonly text: string;
  } | null>(null);

  const statsRef = useRef({
    score: 0,
    combo: 0,
    feverGauge: 0,
    maxCombo: 0,
    totalSorted: 0,
    correctCount: 0,
    mistakeCount: 0,
    trickyCorrectCount: 0,
    trickyEncountered: 0,
    trashChosenCount: 0,
    keepChosenCount: 0,
    mistakes: [] as MistakeRecord[],
    mistakesLog: [] as string[],
    timeLeft: GAME_DURATION_SEC,
    elapsedSec: 0,
    feverTimeLeft: 0,
    currentPhase: 1 as DifficultyPhase,
    finished: false
  });
  const currentPrintRef = useRef<PrintItem>(currentPrint);
  currentPrintRef.current = currentPrint;
  const nextPrintRef = useRef<PrintItem>(nextPrint);
  nextPrintRef.current = nextPrint;

  // 連打防止・ミス後入力ロック制御用
  const lastInputTimeRef = useRef<number>(0);
  const inputLockUntilRef = useRef<number>(0);

  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const missFlashTimerRef = useRef<number | null>(null);
  const inputLockTimerRef = useRef<number | null>(null);
  const phaseBannerTimerRef = useRef<number | null>(null);
  const trickyBadgeTimerRef = useRef<number | null>(null);
  const coverTimerRef = useRef<number | null>(null);
  const flyingTimersRef = useRef<Set<number>>(new Set());
  const lastTickSecRef = useRef<number>(Math.ceil(GAME_DURATION_SEC));
  const floatSeqRef = useRef(0);

  const startPlaying = useCallback(
    (dir: CoverExitDirection = "up") => {
      if (phase === "playing" || coverExitDir !== null) return;
      soundEngine.ensureContext();
      soundEngine.playCorrect(0);
      setCoverExitDir(dir);
      // 表紙がめくれ飛ぶアニメーション完了直後に60秒カウントダウン開始
      coverTimerRef.current = window.setTimeout(() => {
        setPhase("playing");
        setCoverExitDir(null);
      }, 240);
    },
    [coverExitDir, phase]
  );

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
      trickyCorrectCount: statsRef.current.trickyCorrectCount,
      trickyEncountered: statsRef.current.trickyEncountered,
      trashChosenCount: statsRef.current.trashChosenCount,
      keepChosenCount: statsRef.current.keepChosenCount,
      mistakes: [...statsRef.current.mistakes],
      mistakesLog: [...statsRef.current.mistakesLog]
    });
  }, [onFinish]);

  const triggerPhaseBanner = useCallback((text: string) => {
    if (phaseBannerTimerRef.current !== null) {
      clearTimeout(phaseBannerTimerRef.current);
    }
    floatSeqRef.current += 1;
    setPhaseBanner({ id: floatSeqRef.current, text });
    phaseBannerTimerRef.current = window.setTimeout(
      () => setPhaseBanner(null),
      1950
    );
  }, []);

  // playing 状態のときのみ60秒カウントダウン・FEVERタイマー・3フェーズ移行を進行する
  useEffect(() => {
    if (phase !== "playing") return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (statsRef.current.finished) return;
      const dt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;

      statsRef.current.elapsedSec += dt;
      statsRef.current.timeLeft = Math.max(0, statsRef.current.timeLeft - dt);
      setTimeLeft(statsRef.current.timeLeft);

      // 残り5〜1秒の毎秒切り替わり時に静かなカウントダウンチック音を鳴らす
      const currentCeilSec = Math.ceil(statsRef.current.timeLeft);
      if (currentCeilSec !== lastTickSecRef.current) {
        if (currentCeilSec >= 1 && currentCeilSec <= 5) {
          soundEngine.playTick();
        }
        lastTickSecRef.current = currentCeilSec;
      }

      // 時間制FEVERゾーンのカウントダウン
      if (statsRef.current.feverTimeLeft > 0) {
        statsRef.current.feverTimeLeft = Math.max(
          0,
          statsRef.current.feverTimeLeft - dt
        );
        setFeverTimeLeft(statsRef.current.feverTimeLeft);
        if (statsRef.current.feverTimeLeft <= 0) {
          setIsFever(false);
        }
      }

      // 60秒3フェーズ移行時のカットイン演出（20秒 / 45秒）
      const nextPhase = getDifficultyPhase(statsRef.current.elapsedSec);
      if (nextPhase !== statsRef.current.currentPhase) {
        statsRef.current.currentPhase = nextPhase;
        if (nextPhase === 2) {
          triggerPhaseBanner("⚠️ LEVEL 2：ひっかけ＆微妙な書類が増加！");
        } else if (nextPhase === 3) {
          triggerPhaseBanner("🔥 LAST SPURT! 難問ラッシュ突入！");
        }
      }

      if (statsRef.current.timeLeft <= 0) {
        finishOnce();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [phase, finishOnce, triggerPhaseBanner]);

  // スコア表示の高速ロールアップ（実スコアへ滑らかにパラパラ追従する）
  useEffect(() => {
    if (displayScoreRef.current === score) return;

    let rafId = 0;
    const step = () => {
      const current = displayScoreRef.current;
      const diff = score - current;
      if (Math.abs(diff) <= 3) {
        displayScoreRef.current = score;
        setDisplayScore(score);
        return;
      }
      const next =
        current + Math.sign(diff) * Math.max(4, Math.ceil(Math.abs(diff) * 0.28));
      displayScoreRef.current = next;
      setDisplayScore(next);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [score]);

  // アンマウント時のタイマー掃除
  useEffect(() => {
    const flyingTimers = flyingTimersRef.current;
    return () => {
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current);
      if (missFlashTimerRef.current !== null)
        clearTimeout(missFlashTimerRef.current);
      if (inputLockTimerRef.current !== null)
        clearTimeout(inputLockTimerRef.current);
      if (phaseBannerTimerRef.current !== null)
        clearTimeout(phaseBannerTimerRef.current);
      if (trickyBadgeTimerRef.current !== null)
        clearTimeout(trickyBadgeTimerRef.current);
      if (coverTimerRef.current !== null) clearTimeout(coverTimerRef.current);
      flyingTimers.forEach((timerId) => clearTimeout(timerId));
      flyingTimers.clear();
    };
  }, []);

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
      if (phase !== "playing" || statsRef.current.finished) return;

      // 連打対策：ミス後の入力ロック(700ms)＆極端な連続入力(150ms未満)を無視
      const now = performance.now();
      if (now < inputLockUntilRef.current) return;
      if (now - lastInputTimeRef.current < MIN_INPUT_INTERVAL_MS) return;
      lastInputTimeRef.current = now;

      const item = currentPrintRef.current;
      const isCurrentlyFever = statsRef.current.feverTimeLeft > 0;
      const evaluation = evaluateChoice(
        choice,
        item,
        statsRef.current.combo,
        isCurrentlyFever,
        statsRef.current.feverGauge
      );

      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current);
      }
      setFlashZone(choice);
      flashTimerRef.current = window.setTimeout(() => setFlashZone(null), 160);

      const isTrickyItem =
        item.tricky || item.tier === "tricky" || item.tier === "subtle";

      // 飛翔ゴースト＆背景（シュレッダー吸い込み／右紙束）は正解・不正解問わず発火させる
      // （間違えて大事な書類を捨てた際も実際にシュレッダーへ吸い込まれて裁断される）
      floatSeqRef.current += 1;
      const sortEventId = floatSeqRef.current;
      const flyingEntry: FlyingCard = {
        id: sortEventId,
        item,
        side: choice
      };
      setFlyingCards((prev) => [...prev.slice(-4), flyingEntry]);
      const flyTimer = window.setTimeout(() => {
        flyingTimersRef.current.delete(flyTimer);
        setFlyingCards((prev) => prev.filter((c) => c.id !== sortEventId));
      }, 235);
      flyingTimersRef.current.add(flyTimer);

      const impactTimer = window.setTimeout(() => {
        flyingTimersRef.current.delete(impactTimer);
        setLastSortEvent({
          id: sortEventId,
          side: choice,
          theme: item.theme,
          isCorrect: evaluation.isCorrect
        });
        if (!evaluation.isCorrect) return;

        if (choice === "trash") {
          setDeskEffectEvent({
            id: sortEventId,
            side: choice,
            theme: item.theme,
            isTricky: isTrickyItem,
            isFever: evaluation.isFever,
            isCorrect: true
          });
        } else {
          // 右奥（残す）：正解時のみ、下から順に光が上がって頂上に紙が載った瞬間に整列エフェクトを再生
          const snapTimer = window.setTimeout(() => {
            flyingTimersRef.current.delete(snapTimer);
            setDeskEffectEvent({
              id: sortEventId,
              side: choice,
              theme: item.theme,
              isTricky: isTrickyItem,
              isFever: evaluation.isFever,
              isCorrect: true
            });
          }, 145);
          flyingTimersRef.current.add(snapTimer);
        }
      }, 115);
      flyingTimersRef.current.add(impactTimer);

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
      if (choice === "trash") {
        statsRef.current.trashChosenCount += 1;
      } else {
        statsRef.current.keepChosenCount += 1;
      }
      if (isTrickyItem) {
        statsRef.current.trickyEncountered += 1;
      }

      if (evaluation.isCorrect) {
        statsRef.current.correctCount += 1;
        if (item.tricky || item.tier === "tricky" || item.tier === "subtle") {
          statsRef.current.trickyCorrectCount += 1;
        }
        statsRef.current.combo = evaluation.nextCombo;
        statsRef.current.feverGauge = evaluation.nextFeverGauge;
        if (evaluation.nextCombo > statsRef.current.maxCombo) {
          statsRef.current.maxCombo = evaluation.nextCombo;
        }
        statsRef.current.score += evaluation.gainedScore;

        // FEVERゲージ10到達で8.0秒の時間制FEVER突入＆残り時間+3.0秒回復
        if (evaluation.justEnteredFever) {
          statsRef.current.feverTimeLeft = FEVER_DURATION_SEC;
          setFeverTimeLeft(FEVER_DURATION_SEC);
          statsRef.current.timeLeft = Math.min(
            GAME_DURATION_SEC,
            statsRef.current.timeLeft + evaluation.timeBonusSec
          );
          floatSeqRef.current += 1;
          setTimeBonusEffectId(floatSeqRef.current);
        }

        // フローティングスコア演出
        floatSeqRef.current += 1;
        setFloatingScore({
          id: floatSeqRef.current,
          text: `+${evaluation.gainedScore}${evaluation.isFever ? "!" : ""}`,
          fever: evaluation.isFever
        });

        // ひっかけ・難問見破り専用バッジ表示（中央上部トーストと衝突しないよう一本化）
        if (item.tier === "subtle" || item.tier === "tricky" || item.tricky) {
          if (trickyBadgeTimerRef.current !== null) {
            clearTimeout(trickyBadgeTimerRef.current);
          }
          floatSeqRef.current += 1;
          const isSubtle = item.tier === "subtle";
          setTrickyBadge({
            id: floatSeqRef.current,
            text: isSubtle ? "💎 難問見破り +100pt" : "🔎 見破り +50pt",
            isSubtle
          });
          trickyBadgeTimerRef.current = window.setTimeout(
            () => setTrickyBadge(null),
            920
          );
        }

        // 3層合成の仕分け正解音（FEVER突入時はジングルも重ねる）
        soundEngine.playSortSuccess(choice, evaluation.nextCombo, isTrickyItem);
        if (evaluation.justEnteredFever) {
          soundEngine.playFever();
        }
      } else {
        statsRef.current.mistakeCount += 1;
        // ミス時はコンボ半減＋FEVERゲージ0リセット＋FEVER解除＋2.5秒ペナルティ
        statsRef.current.combo = evaluation.nextCombo;
        statsRef.current.feverGauge = 0;
        statsRef.current.feverTimeLeft = 0;
        setFeverTimeLeft(0);
        statsRef.current.timeLeft = Math.max(
          0,
          statsRef.current.timeLeft - evaluation.timePenaltySec
        );
        statsRef.current.mistakesLog.push(item.missMsg);
        statsRef.current.mistakes.push({
          printId: item.id,
          title: item.title,
          answer: item.answer,
          chosen: choice,
          tricky: item.tricky,
          missMsg: item.missMsg
        });

        // ミス時の赤ビネット＋「×」＋タイマー「-2.5秒」演出
        floatSeqRef.current += 1;
        setMissEffectId(floatSeqRef.current);
        setMissFlash(true);
        if (missFlashTimerRef.current !== null) {
          clearTimeout(missFlashTimerRef.current);
        }
        missFlashTimerRef.current = window.setTimeout(
          () => setMissFlash(false),
          240
        );

        soundEngine.playWrong();
        if (evaluation.feedbackMessage) {
          showFeedback(evaluation.feedbackMessage, false);
        }
      }

      setScore(statsRef.current.score);
      setCombo(statsRef.current.combo);
      setFeverGauge(statsRef.current.feverGauge);
      setIsFever(statsRef.current.feverTimeLeft > 0);
      setTimeLeft(statsRef.current.timeLeft);

      if (statsRef.current.timeLeft <= 0) {
        finishOnce();
        return;
      }

      const advanceToNextCard = () => {
        if (statsRef.current.finished) return;
        const promotedPrint = nextPrintRef.current;
        const history = recentTitlesRef.current.slice(-6);
        const upcomingPrint = generateNextPrint(
          baseDate,
          statsRef.current.totalSorted + 1,
          history,
          Math.random,
          statsRef.current.elapsedSec
        );
        recentTitlesRef.current = [...history, upcomingPrint.title].slice(-6);
        setCurrentPrint(promotedPrint);
        setNextPrint(upcomingPrint);
      };

      if (evaluation.isCorrect) {
        advanceToNextCard();
      } else {
        // ミス時は 480ms 間ミスカードをホールドして理由を見せ、解除と同時に次カードへ切替
        inputLockUntilRef.current = now + MISS_INPUT_LOCK_MS;
        setInputLocked(true);
        if (inputLockTimerRef.current !== null) {
          clearTimeout(inputLockTimerRef.current);
        }
        inputLockTimerRef.current = window.setTimeout(() => {
          setInputLocked(false);
          advanceToNextCard();
        }, MISS_INPUT_LOCK_MS);
      }
    },
    [baseDate, finishOnce, phase, showFeedback]
  );

  // キーボード操作（ready時は任意キーで即開始、playing時は左右仕分け）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (phase === "ready") {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          e.preventDefault();
          startPlaying("left");
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          e.preventDefault();
          startPlaying("right");
        } else if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          startPlaying("up");
        }
        return;
      }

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
  }, [handleChoice, phase, startPlaying]);

  const timeRatio = Math.max(0, Math.min(1, timeLeft / GAME_DURATION_SEC));
  const isDanger = phase === "playing" && timeLeft <= 10.0;
  const activeTrash = dragDir === "trash" || flashZone === "trash";
  const activeKeep = dragDir === "keep" || flashZone === "keep";
  const feverRemaining = Math.max(1, FEVER_COMBO_THRESHOLD - feverGauge);
  const feverProgress = Math.min(1, feverGauge / FEVER_COMBO_THRESHOLD);
  const feverTimeRatio = Math.max(
    0,
    Math.min(1, feverTimeLeft / FEVER_DURATION_SEC)
  );

  return (
    <section className="relative flex h-full w-full flex-col justify-between gap-2 px-2.5 pt-2.5 sm:px-4 sm:pt-3">
      {/* ゲーム風フローティングHUD（Webナビバー枠を排し、要素を立体配置） */}
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 sm:gap-4">
        {/* 左：卓上日めくりカレンダー（リング金具・赤ヘッダー・1列で見やすい日付表記・紙の厚み） */}
        <div
          className="relative mt-1 min-w-[104px] -rotate-1 select-none sm:min-w-[122px]"
          title={`今日の日付：${calendarInfo.year}年${calendarInfo.month}月${calendarInfo.day}日（${calendarInfo.weekday}）`}
        >
          {/* カレンダー上部の2連リング金具 */}
          <span className="pointer-events-none absolute -top-2 left-4 z-20 h-3.5 w-2 rounded-full border-2 border-[#7b756d] bg-[#e8e3db] shadow-2xs" />
          <span className="pointer-events-none absolute -top-2 right-4 z-20 h-3.5 w-2 rounded-full border-2 border-[#7b756d] bg-[#e8e3db] shadow-2xs" />

          {/* 日めくり本体（下辺にめくる紙の重なりを表現） */}
          <div className="relative overflow-hidden rounded-[7px] border border-[#cfc6b8] bg-[#fffdf9] text-center shadow-[0_2px_0_#ebe4d8,0_4px_0_#d5cbbd,0_7px_14px_rgba(24,14,6,0.42)]">
            {/* 赤いヘッダー帯 */}
            <div className="bg-gradient-to-b from-[#d94336] to-[#b92f23] px-2 pb-0.5 pt-1.5 text-[9.5px] font-black tracking-widest text-white">
              {calendarInfo.year}年
            </div>

            {/* 1列で見やすい日付表示（例：12月14日(月)） */}
            <div className="relative flex items-baseline justify-center gap-0.5 whitespace-nowrap px-2.5 py-1">
              <span
                className={`text-sm font-black leading-none tabular-nums sm:text-base ${
                  calendarInfo.isSunday
                    ? "text-[#c93b2b]"
                    : calendarInfo.isSaturday
                      ? "text-[#21618c]"
                      : "text-[#2b241d]"
                }`}
              >
                {calendarInfo.month}月{calendarInfo.day}日
              </span>
              <span
                className={`text-[10px] font-extrabold ${
                  calendarInfo.isSunday
                    ? "text-[#c93b2b]"
                    : calendarInfo.isSaturday
                      ? "text-[#21618c]"
                      : "text-[#6b655e]"
                }`}
              >
                ({calendarInfo.weekday})
              </span>
              {/* 右下のわずかなめくれ角 */}
              <span className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 bg-gradient-to-tl from-[#ded5c6] via-[#f0e9dc] to-transparent" />
            </div>
          </div>

          {/* 初見向け：今日の日付が期限判定の基準であることを示すガイド吹き出し（Ready時のみ） */}
          {phase === "ready" && (
            <div className="pointer-events-none absolute left-0 top-full z-30 mt-1.5 whitespace-nowrap rounded-lg bg-[#2b241d]/95 px-2 py-1 text-[10px] font-black text-[#ffd166] shadow-md">
              ▲ 今日の日付を基準に判断！
            </div>
          )}
        </div>

        {/* 中央：タイマーゲージ（暗い床背景に映えるゲームHUDスタイル） */}
        <div className="relative flex min-w-0 flex-col gap-1 rounded-xl bg-[#261a10]/65 px-3 py-1.5 backdrop-blur-[2px]">
          {missEffectId !== null && (
            <div
              key={`pen-${missEffectId}`}
              className="animate-penalty-float pointer-events-none absolute left-1/2 top-full z-40 mt-0.5 whitespace-nowrap rounded-full bg-[#c93b2b] px-2 py-0.5 text-[11px] font-black text-white shadow-sm"
            >
              -{MISS_PENALTY_SEC.toFixed(1)}秒!
            </div>
          )}
          {timeBonusEffectId !== null && (
            <div
              key={`bonus-${timeBonusEffectId}`}
              className="animate-penalty-float pointer-events-none absolute left-1/2 top-full z-40 mt-0.5 whitespace-nowrap rounded-full bg-[#1f7a5c] px-2.5 py-0.5 text-[11px] font-black text-[#fff3b0] shadow-sm"
            >
              +{FEVER_TIME_BONUS_SEC.toFixed(1)}秒!
            </div>
          )}
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] font-extrabold tracking-widest text-[#e6d5bf]">
              TIME
            </span>
            <div className="flex items-baseline gap-0.5">
              <span
                className={`text-xl font-black leading-none tabular-nums sm:text-2xl ${
                  isDanger ? "animate-pulse text-[#ff6b5e]" : "text-white"
                }`}
              >
                {timeLeft.toFixed(1)}
              </span>
              <span className="text-[10px] font-bold text-[#e6d5bf]">秒</span>
            </div>
          </div>
          <div
            className={`h-2 w-full overflow-hidden rounded-full bg-black/40 ${
              isDanger ? "animate-danger-bar-pulse ring-1 ring-[#ff4d3d]/80" : ""
            }`}
          >
            <div
              style={{ transform: `scaleX(${timeRatio})` }}
              className={`h-full w-full origin-left rounded-full ${
                isDanger
                  ? "bg-gradient-to-r from-[#ff3b2f] via-[#ff6b5e] to-[#ff9b8f]"
                  : "bg-gradient-to-r from-[#2ecc71] to-[#7bed9f]"
              }`}
            />
          </div>
        </div>

        {/* 右：スコアバッジ ＋ ゲーム風アイコンボタン（🏆・🔊） */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="min-w-[74px] rounded-xl bg-[#261a10]/65 px-2.5 py-1 text-right backdrop-blur-[2px] sm:min-w-[92px]">
            <div className="text-[9px] font-extrabold tracking-widest text-[#e6d5bf]">
              {phase === "ready" ? "BEST" : "SCORE"}
            </div>
            <div className="text-lg font-black leading-tight tabular-nums text-[#ffd166] sm:text-xl">
              {(phase === "ready" ? localHighscore : displayScore).toLocaleString()}
            </div>
          </div>

          {phase === "ready" && (
            <button
              type="button"
              onClick={onOpenLeaderboard}
              aria-label="ランキングを開く"
              title="オンラインランキング"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#f5c542]/50 bg-[#261a10]/75 text-base shadow-sm transition hover:scale-105 active:scale-95"
            >
              🏆
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-label="サウンド切替"
            title="サウンド ON/OFF"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-[#261a10]/75 text-base shadow-sm transition hover:scale-105 active:scale-95"
          >
            {soundEnabled ? "🔊" : "🔇"}
          </button>
        </div>
      </header>

      {/* フィードバックトースト */}
      {feedback && (
        <div
          className={`pointer-events-none absolute left-1/2 top-20 z-40 max-w-[90%] -translate-x-1/2 rounded-xl px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg sm:text-sm ${
            feedback.ok
              ? "bg-[#1f7a5c]"
              : "animate-toast-shake bg-[#c93b2b]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* メイン木目テーブルエリア */}
      <main
        className={`wood-table-surface relative mb-1 flex min-h-0 flex-1 flex-col items-center justify-end overflow-hidden rounded-2xl px-2 pb-2.5 pt-2 transition-all duration-300 ${
          isFever ? "wood-table-fever" : ""
        }`}
      >
        {/* ミス時の一瞬の赤フラッシュ＆中央「×」スタンプ */}
        {missFlash && (
          <div className="pointer-events-none absolute inset-0 z-30 shadow-[inset_0_0_48px_rgba(217,67,54,0.55)]" />
        )}
        {missEffectId !== null && (
          <div
            key={`miss-${missEffectId}`}
            className="animate-miss-mark pointer-events-none absolute left-1/2 top-[48%] z-40 flex h-20 w-20 items-center justify-center rounded-full border-4 border-[#d94336] bg-white/90 text-4xl font-black text-[#d94336] shadow-lg"
          >
            ✕
          </div>
        )}

        {/* 難易度フェーズ切替カットイン */}
        {phaseBanner && (
          <div
            key={phaseBanner.id}
            className="animate-phase-pop pointer-events-none absolute left-1/2 top-14 z-40 whitespace-nowrap rounded-full border border-[#ffd166] bg-[#2b241d]/95 px-4 py-1 text-xs font-black text-[#ffd166] shadow-lg"
          >
            {phaseBanner.text}
          </div>
        )}

        {/* プレイ中コンボ＆フィーバー残りゲージ（テーブル上中央オーバーレイ） */}
        {phase === "playing" && (
          <div className="pointer-events-none absolute left-1/2 top-2 z-30 flex -translate-x-1/2 flex-col items-center gap-1">
            {isFever ? (
              <div
                className={`${
                  combo % 2 === 0 ? "animate-combo-pop-a" : "animate-combo-pop-b"
                } flex flex-col items-center gap-0.5 rounded-xl bg-gradient-to-r from-[#e67e22] via-[#f1c40f] to-[#e67e22] px-3.5 py-1 text-[#2b1d00] shadow-md`}
              >
                <div className="whitespace-nowrap text-[11px] font-black">
                  ✨ FEVER ×1.5！ {combo} COMBO（残り {feverTimeLeft.toFixed(1)}秒） ✨
                </div>
                <div className="h-1 w-40 overflow-hidden rounded-full bg-[#2b1d00]/20">
                  <div
                    style={{ transform: `scaleX(${feverTimeRatio})` }}
                    className="h-full w-full origin-left rounded-full bg-[#2b1d00]"
                  />
                </div>
              </div>
            ) : combo >= 2 ? (
              <div
                className={`${
                  combo % 2 === 0 ? "animate-combo-pop-a" : "animate-combo-pop-b"
                } flex flex-col items-center gap-0.5 rounded-xl bg-[#2b241d]/90 px-3 py-1 text-white shadow-sm`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <span>{combo} COMBO</span>
                  <span className="rounded-full bg-[#e69d24] px-1.5 text-[10px] text-[#2b241d]">
                    x{getComboMultiplier(combo).toFixed(1)}
                  </span>
                  <span className="text-[9.5px] text-[#e6d5bf]">
                    あと{feverRemaining}でFEVER
                  </span>
                </div>
                <div className="h-1 w-28 overflow-hidden rounded-full bg-white/20">
                  <div
                    style={{ transform: `scaleX(${feverProgress})` }}
                    className="h-full w-full origin-left rounded-full bg-[#f1c40f]"
                  />
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* 背景：左奥＝卓上シュレッダー ／ 右奥＝3D必要プリント紙束 */}
        <SortedPilesBackdrop
          trashPile={trashPile}
          keepPile={keepPile}
          trashTotal={trashTotal}
          keepTotal={keepTotal}
          activeTrash={activeTrash}
          activeKeep={activeKeep}
          lastSortEvent={lastSortEvent}
        />

        {/* 60fps 透過Canvas物理パーティクル層（短冊くず・風切り線・光の粒・見破り一閃） */}
        <DeskEffectsCanvas effectEvent={deskEffectEvent} />

        {/* ひっかけ・難問見破りバッジ */}
        {trickyBadge && (
          <div
            key={`tricky-${trickyBadge.id}`}
            className={`animate-tricky-badge pointer-events-none absolute left-1/2 top-[26%] z-40 whitespace-nowrap rounded-full border-2 px-3.5 py-1 text-xs font-black tracking-wide shadow-lg sm:text-sm ${
              trickyBadge.isSubtle
                ? "border-[#fde68a] bg-gradient-to-r from-[#1e3a8a] via-[#4338ca] to-[#1e3a8a] text-[#fef08a]"
                : "border-[#fcd34d] bg-gradient-to-r from-[#2b241d] via-[#453424] to-[#2b241d] text-[#ffd166]"
            }`}
          >
            {trickyBadge.text}
          </div>
        )}

        {/* 正解時のフローティングスコアポップアップ */}
        {floatingScore && (
          <div
            key={floatingScore.id}
            className={`animate-score-float pointer-events-none absolute left-1/2 top-[34%] z-40 font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] ${
              floatingScore.fever
                ? "text-3xl text-[#ffcf33]"
                : "text-2xl text-[#2ecc71]"
            }`}
          >
            {floatingScore.text}
          </div>
        )}

        {/* 中央手前（下側）：プリントの山（ready時は表紙プリント、playing時は本編プリント） */}
        <div className="relative z-10 flex w-full items-end justify-center pb-0.5 pt-20 sm:pt-24">
          <div className="pointer-events-none absolute bottom-1 h-[250px] w-[275px] max-w-[86%] -translate-x-2 -rotate-2 rounded-[4px] border border-[#cfc5b5] bg-[#ebe4d6] shadow-md sm:h-[285px] sm:w-[295px]" />
          <div className="pointer-events-none absolute bottom-2 h-[245px] w-[280px] max-w-[88%] translate-x-1.5 rotate-1 rounded-[4px] border border-[#cfc5b5] bg-[#f4efe5] shadow-md sm:h-[280px] sm:w-[300px]" />

          <div className="relative z-10 flex w-full origin-bottom scale-[0.92] items-end justify-center sm:scale-[0.96]">
            {phase === "ready" ? (
              <div className="relative flex w-full items-end justify-center">
                {/* 表紙のすぐ後ろに1枚目の本編プリントを配置（ドラッグ・飛散中に覗いて見える） */}
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center">
                  <div className="origin-bottom translate-y-1 scale-[0.97] opacity-95">
                    <PrintCard
                      key={`preview-${currentPrint.id}`}
                      item={currentPrint}
                      disabled
                      onChoice={() => {}}
                      onDragDirectionChange={() => {}}
                    />
                  </div>
                </div>
                <div className="relative z-10">
                  <CoverPrintCard
                    localHighscore={localHighscore}
                    externalExitDir={coverExitDir}
                    onStartTrigger={startPlaying}
                    onDragDirectionChange={setDragDir}
                  />
                </div>
              </div>
            ) : (
              <div className="relative flex w-full items-end justify-center">
                {/* 手前カードのすぐ後ろに次のプリントを配置（スワイプ中に実物が見える） */}
                <div className="pointer-events-none absolute inset-0 flex items-end justify-center">
                  <div className="origin-bottom translate-y-1 scale-[0.97] opacity-95 transition-transform duration-150">
                    <PrintCard
                      key={nextPrint.id}
                      item={nextPrint}
                      disabled
                      onChoice={() => {}}
                      onDragDirectionChange={() => {}}
                    />
                  </div>
                </div>
                <div
                  key={`rise-${currentPrint.id}`}
                  className={`animate-card-rise relative z-10 rounded-[6px] transition-all ${
                    inputLocked ? "ring-4 ring-[#d94336]/90 brightness-95" : ""
                  }`}
                >
                  <PrintCard
                    key={currentPrint.id}
                    item={currentPrint}
                    disabled={statsRef.current.finished || inputLocked}
                    onChoice={handleChoice}
                    onDragDirectionChange={setDragDir}
                  />
                </div>

                {/* 非ブロッキング飛翔ゴーストカード（連打・高速操作を一切阻害しない） */}
                {flyingCards.map((fc) => (
                  <div
                    key={`fly-${fc.id}`}
                    className={`pointer-events-none absolute inset-0 z-30 flex items-end justify-center ${
                      fc.side === "trash"
                        ? "animate-fly-to-shredder"
                        : "animate-fly-to-keep"
                    }`}
                  >
                    <PrintCard
                      item={fc.item}
                      disabled
                      onChoice={() => {}}
                      onDragDirectionChange={() => {}}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 下部ゲームパッド風アクションボタン（セーフエリア対応） */}
      <footer className="safe-bottom">
        {phase === "ready" ? (
          <div className="flex items-center justify-center rounded-xl bg-[#261a10]/65 px-4 py-2.5 text-center text-xs font-extrabold text-[#f5efe6] backdrop-blur-[2px]">
            <span>👆 上の表紙プリントをタップ／スワイプ、または Space / Enter でスタート</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={inputLocked}
              onClick={() => handleChoice("trash")}
              className={`flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#e55347] to-[#c93b2b] px-3 py-3.5 text-base font-black text-white shadow-[0_5px_0_#8f2419,0_6px_14px_rgba(0,0,0,0.28)] transition ${
                inputLocked
                  ? "cursor-not-allowed opacity-55 brightness-75"
                  : "cursor-pointer active:translate-y-0.5 active:shadow-[0_2px_0_#8f2419]"
              }`}
            >
              <span>←</span>
              <span>捨てる（不要）</span>
            </button>
            <button
              type="button"
              disabled={inputLocked}
              onClick={() => handleChoice("keep")}
              className={`flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-3 py-3.5 text-base font-black text-white shadow-[0_5px_0_#14533e,0_6px_14px_rgba(0,0,0,0.28)] transition ${
                inputLocked
                  ? "cursor-not-allowed opacity-55 brightness-75"
                  : "cursor-pointer active:translate-y-0.5 active:shadow-[0_2px_0_#14533e]"
              }`}
            >
              <span>残す（必要）</span>
              <span>→</span>
            </button>
          </div>
        )}
      </footer>
    </section>
  );
}
