import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { PaperSize, PrintTheme, SortChoice } from "../types/game";
import { ShredderBinCanvas, type ShredBinEvent } from "./ShredderBinCanvas";

/** 背景のテーブル奥に積み上がる1枚のプリント情報 */
export interface SortedPaperRecord {
  readonly id: string;
  readonly side: SortChoice;
  readonly theme: PrintTheme;
  readonly size: PaperSize;
  readonly title: string;
  readonly rotation: number;
  readonly offsetX: number;
}

/** 直近の仕分け着地イベント（シュレッダー吸い込み・右紙束の光ウェーブ＆着地トリガー） */
export interface SortBackdropEvent {
  readonly id: number;
  readonly side: SortChoice;
  readonly theme?: PrintTheme;
  readonly isCorrect?: boolean;
}

interface SortedPilesBackdropProps {
  readonly trashPile: readonly SortedPaperRecord[];
  readonly keepPile: readonly SortedPaperRecord[];
  readonly trashTotal: number;
  readonly keepTotal: number;
  readonly activeTrash: boolean;
  readonly activeKeep: boolean;
  readonly lastSortEvent?: SortBackdropEvent | null;
}

/** 机の奥に積まれる大きめサイズの3Dプリント（実物の縦横比を反映） */
const STACK_SIZE_CLASS: Record<PaperSize, string> = {
  a4: "h-[116px] w-[96px] sm:h-[138px] sm:w-[114px]",
  flyer: "h-[112px] w-[104px] sm:h-[132px] sm:w-[122px]",
  slip: "h-[88px] w-[112px] sm:h-[102px] sm:w-[132px]",
  receipt: "h-[114px] w-[68px] sm:h-[134px] sm:w-[78px]",
  memo: "h-[92px] w-[92px] sm:h-[106px] sm:w-[106px]"
};

/** 紙テーマごとの配色（下辺に厚めの断面エッジを付けて3Dのかさを強調） */
const STACK_THEME_CLASS: Record<PrintTheme, string> = {
  "theme-official":
    "bg-white border-t-[4px] border-t-[#34495e] border-b-[3px] border-b-[#c2b9aa]",
  "theme-invoice":
    "bg-[#fdfeff] border-t-[4px] border-t-[#2471a3] border-b-[3px] border-b-[#b1c5d6]",
  "theme-flyer":
    "bg-[#fffef8] border-t-[4px] border-t-[#d93829] border-b-[3px] border-b-[#d4a03a]",
  "theme-memo":
    "bg-[#fffef5] border-l-[4px] border-l-[#d4ac0d] border-b-[3px] border-b-[#cfc286]",
  "theme-scrap":
    "bg-[#f0eee9] border-[#c5bfb5] border-b-[3px] border-b-[#a69f93]"
};

/** 投入口へ吸い込まれる紙のテーマ配色 */
const FEED_SHEET_COLORS: Record<
  PrintTheme,
  { readonly bg: string; readonly topBorder: string }
> = {
  "theme-official": { bg: "#ffffff", topBorder: "#34495e" },
  "theme-invoice": { bg: "#f0f9ff", topBorder: "#2471a3" },
  "theme-flyer": { bg: "#fffbeb", topBorder: "#dc2626" },
  "theme-memo": { bg: "#fefce8", topBorder: "#ca8a04" },
  "theme-scrap": { bg: "#f5f5f4", topBorder: "#78716c" }
};

/**
 * 木目テーブルの奥側（左右）に
 * - 左奥：画面と調和するソフト立体イラスト調の卓上シュレッダー＋物理落下＆山形堆積Canvas（リマウントなし）
 * - 右奥：一番下から順に光が駆け上がり、頂上に新しいプリントが載って整列エフェクトが走る3D紙束
 * を配置する背景リアクションレイヤー
 */
export function SortedPilesBackdrop({
  keepPile,
  trashTotal,
  keepTotal,
  activeTrash,
  activeKeep,
  lastSortEvent = null
}: SortedPilesBackdropProps) {
  const [shredderScope, animateShredder] = useAnimate();
  const [keepPileScope, animateKeepPile] = useAnimate();

  const [shredLedMode, setShredLedMode] = useState<"idle" | "ok" | "miss">("idle");
  const [shredBinEvent, setShredBinEvent] = useState<ShredBinEvent | null>(null);
  const [feedSheet, setFeedSheet] = useState<{
    readonly id: number;
    readonly theme: PrintTheme;
  } | null>(null);
  const [keepWaveId, setKeepWaveId] = useState(0);
  const lastProcessedEventIdRef = useRef<number>(0);

  // 光のウェーブが下から上まで駆け上がる合計時間（ms）
  const existingCount = Math.max(0, keepPile.length - 1);
  const perPaperDelayMs =
    existingCount > 0 ? Math.min(28, 150 / existingCount) : 0;
  const topLandDelaySec =
    existingCount > 0 ? (existingCount * perPaperDelayMs + 35) / 1000 : 0.02;
  const topLandDelayRef = useRef(topLandDelaySec);
  topLandDelayRef.current = topLandDelaySec;

  useEffect(() => {
    if (!lastSortEvent) return;
    // 同一イベントIDの再実行を完全に防ぐ（keepPile増加等で不要にシュレッダーが再再生されるバグを根絶）
    if (lastSortEvent.id === lastProcessedEventIdRef.current) return;
    lastProcessedEventIdRef.current = lastSortEvent.id;

    if (lastSortEvent.side === "trash") {
      const theme = lastSortEvent.theme ?? "theme-official";
      const isCorrect = lastSortEvent.isCorrect ?? true;
      setFeedSheet({ id: lastSortEvent.id, theme });
      setShredBinEvent({ id: lastSortEvent.id, theme });
      setShredLedMode(isCorrect ? "ok" : "miss");

      // リマウントせずにシュレッダー本体だけをブルッと振動（ShredderBinCanvasの堆積を保持）
      void animateShredder(
        shredderScope.current,
        {
          x: [0, -2.5, 2.2, -1.5, 1, 0],
          y: [0, 1.8, -0.8, 1.2, 0]
        },
        { duration: 0.28, ease: "easeOut" }
      );

      const ledTimer = window.setTimeout(() => setShredLedMode("idle"), 360);
      return () => clearTimeout(ledTimer);
    }

    // 右奥（残す）：正解時のみ下から光ウェーブ＋着地スプリングバウンドを再生
    const isCorrect = lastSortEvent.isCorrect ?? true;
    if (!isCorrect) return;

    setKeepWaveId(lastSortEvent.id);
    const bounceDelayMs = Math.round(topLandDelayRef.current * 1000) + 40;
    const bounceTimer = window.setTimeout(() => {
      void animateKeepPile(
        keepPileScope.current,
        {
          y: [0, 4.5, -1.5, 0],
          scaleX: [1, 1.025, 0.995, 1],
          scaleY: [1, 0.96, 1.01, 1]
        },
        { duration: 0.26, ease: "easeOut" }
      );
    }, bounceDelayMs);

    return () => clearTimeout(bounceTimer);
  }, [
    animateKeepPile,
    animateShredder,
    keepPileScope,
    lastSortEvent,
    shredderScope
  ]);

  return (
    <div
      aria-hidden="true"
      className="desk-3d-stage pointer-events-none absolute inset-x-0 top-0 z-0 h-[270px] overflow-visible sm:h-[300px]"
    >
      {/* テーブルの奥の縁ライン（奥行き感を演出） */}
      <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#4a3119]/35 to-transparent" />

      {/* =========================================================
          左奥：ソフト立体イラスト調の家庭用卓上シュレッダー（捨てる）
          ========================================================= */}
      <div className="absolute left-[2.5%] top-2 flex h-[234px] w-[148px] flex-col items-center justify-end sm:left-[4.5%] sm:top-2.5 sm:h-[260px] sm:w-[178px] md:left-[6.5%]">
        {/* 机上の柔らかい落ち影 */}
        <div className="absolute bottom-2.5 h-8 w-[132px] rounded-full bg-[#3a220c]/32 blur-[6px] sm:w-[158px]" />

        {/* シュレッダー本体（固定マウント＋useAnimate駆動で堆積Canvasを絶対にリセットしない） */}
        <div
          ref={shredderScope}
          className={`relative z-20 mb-4 flex w-[134px] flex-col transition-transform duration-150 sm:w-[160px] ${
            activeTrash
              ? "scale-[1.04] drop-shadow-[0_0_10px_rgba(229,83,71,0.55)]"
              : ""
          }`}
        >
          {/* 投入口へズズズッと飲み込まれる紙のアニメーション（投入口より上にはみ出さないクリップ） */}
          <div className="pointer-events-none absolute -top-9 left-1/2 z-30 h-12 w-[66%] -translate-x-1/2 overflow-hidden">
            <AnimatePresence>
              {feedSheet && (
                <motion.div
                  key={feedSheet.id}
                  initial={{ y: -6, opacity: 1, scaleX: 1 }}
                  animate={{ y: 46, opacity: [1, 1, 0.9, 0], scaleX: 0.96 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: "linear" }}
                  style={{
                    backgroundColor: FEED_SHEET_COLORS[feedSheet.theme].bg,
                    borderTopColor: FEED_SHEET_COLORS[feedSheet.theme].topBorder
                  }}
                  className="mx-auto flex h-11 w-full flex-col justify-between rounded-t-[2px] border border-b-0 border-[#c9c1b5] border-t-[4px] p-1.5 shadow-sm"
                >
                  <span className="h-[2.5px] w-4/5 rounded bg-[#9c9489]/70" />
                  <span className="h-[2px] w-full rounded bg-[#c2bab0]/80" />
                  <span className="h-[2px] w-3/4 rounded bg-[#c2bab0]/80" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 上面天板（斜め俯瞰パースのクリームグレーヘッド） */}
          <div className="relative z-20 mx-auto w-[96%]">
            <svg
              viewBox="0 0 160 44"
              className="block w-full drop-shadow-[0_2px_2px_rgba(40,28,16,0.22)]"
              aria-hidden="true"
            >
              <path
                d="M14 5 Q16 2 22 2 L138 2 Q144 2 146 5 L157 34 Q158 38 153 38 L7 38 Q2 38 3 34 Z"
                fill="url(#shredderTopGrad)"
                stroke="#b8afa2"
                strokeWidth="1.5"
              />
              <path
                d="M3 34 Q2 38 7 38 L153 38 Q158 38 157 34 L157 41 Q157 43 153 43 L7 43 Q3 43 3 41 Z"
                fill="#c8bfb2"
              />
              <path
                d="M25 14 L135 14 L140 27 L20 27 Z"
                fill="#d6cfc3"
                stroke="#bdb4a7"
                strokeWidth="1"
              />
              <rect x="27" y="18" width="106" height="6" rx="2.5" fill="#1e2022" />
              <line
                x1="32"
                y1="21"
                x2="128"
                y2="21"
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.7"
              />
              <rect x="122" y="6" width="18" height="5" rx="2.5" fill="#7c756c" />
              <rect x="131" y="6.5" width="7.5" height="4" rx="2" fill="#f5f2ec" />
              <circle
                cx="25"
                cy="8.5"
                r="3.2"
                fill={
                  shredLedMode === "miss"
                    ? "#f87171"
                    : shredLedMode === "ok"
                      ? "#86efac"
                      : "#22c55e"
                }
                stroke={shredLedMode === "miss" ? "#991b1b" : "#166534"}
                strokeWidth="0.8"
              />
              <defs>
                <linearGradient id="shredderTopGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f8f5ef" />
                  <stop offset="100%" stopColor="#e5dfd5" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* 正面ボディ（マットなチャコールブラウン＋大きな半透明ダストボックス窓） */}
          <div className="-mt-1.5 flex flex-col overflow-hidden rounded-b-[12px] border border-[#5d5750] border-t-0 bg-gradient-to-b from-[#55504a] via-[#46413c] to-[#35312d] px-2 pb-2 pt-2 shadow-[0_10px_18px_rgba(24,14,6,0.42)]">
            <div className="mb-1.5 flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1">
                <span className="rounded-[3px] bg-[#c93b2b] px-1.5 py-0.5 text-[10.5px] font-black tracking-wider text-white shadow-xs">
                  捨てる
                </span>
                <span className="text-[9px] font-bold text-[#d8d2c9]">← / A</span>
              </div>
              <span className="text-[9.5px] font-extrabold tabular-nums text-[#f3efe8]">
                {trashTotal}枚
              </span>
            </div>

            {/* 大きな半透明ダストボックス窓（短冊が降ってきて確実に山なりに堆積） */}
            <div className="relative h-[98px] w-full overflow-hidden rounded-[8px] border-2 border-[#6e6860] bg-gradient-to-b from-[#2b2a29]/92 via-[#232221]/90 to-[#1c1b1a]/95 shadow-[inset_0_4px_10px_rgba(0,0,0,0.55)] sm:h-[114px]">
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-3 bg-gradient-to-b from-black/65 to-transparent" />

              <ShredderBinCanvas shredEvent={shredBinEvent} />

              <div className="pointer-events-none absolute right-1.5 top-3 z-20 flex items-center gap-0.5 opacity-45">
                <span className="text-[7px] font-black text-white">MAX</span>
                <span className="h-[1px] w-2 bg-white" />
              </div>

              <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-br from-white/16 via-transparent to-black/15" />
              <div className="pointer-events-none absolute -left-3 top-0 z-20 h-full w-6 -skew-x-12 bg-white/12" />
            </div>

            <div className="mx-auto mt-1.5 h-1.5 w-10 rounded-full bg-[#24211e]/80 shadow-[inset_0_1px_1px_rgba(0,0,0,0.6)]" />
          </div>
        </div>
      </div>

      {/* =========================================================
          右奥：下から順に光が上がり、頂上にプリントが載って光る紙束（残す）
          ========================================================= */}
      <div className="absolute right-[2.5%] top-2 flex h-[234px] w-[148px] flex-col items-center justify-end sm:right-[4.5%] sm:top-2.5 sm:h-[260px] sm:w-[178px] md:right-[6.5%]">
        {/* 紙束の上部（奥側）に置かれた「残す」の紙札 */}
        <div
          className={`absolute top-0 z-40 flex min-w-[94px] rotate-1 flex-col items-center rounded-[2px] border border-[#d6c9b4] bg-[#fffdf7] px-3 py-1 shadow-[0_4px_8px_rgba(40,24,10,0.26),0_1px_0_#c9baa2] transition-transform duration-150 sm:min-w-[116px] sm:px-4 ${
            activeKeep ? "scale-110 ring-2 ring-[#1f7a5c]/80" : ""
          }`}
        >
          <span className="absolute -top-1.5 h-2.5 w-8 -rotate-1 bg-[#cde3d8]/90 shadow-2xs" />
          <span className="text-base font-black tracking-widest text-[#1f7a5c] sm:text-lg">
            残す
          </span>
          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#7c7267]">
            <span>→ / D</span>
            <span>·</span>
            <span className="tabular-nums">{keepTotal}枚</span>
          </div>
        </div>

        {/* 右奥の書類トレイ／バインダーベース */}
        <div
          className={`desk-3d-tray absolute bottom-3.5 h-[126px] w-[116px] rounded-[6px] border-2 border-[#165943]/80 bg-gradient-to-b from-[#1d6e53]/85 to-[#134c39]/95 shadow-[0_8px_16px_rgba(24,14,6,0.34),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-150 sm:h-[144px] sm:w-[136px] ${
            activeKeep ? "ring-2 ring-[#6ee7b7]/80 brightness-110" : ""
          }`}
        >
          <div className="absolute inset-2 rounded-[3px] border border-dashed border-[#a7f3d0]/35" />
        </div>

        {/* 積み上がった必要プリント（固定マウント＋useAnimate駆動） */}
        <div
          ref={keepPileScope}
          className="relative flex h-full w-full items-end justify-center"
        >
          {keepPile.map((paper, idx) => {
            const stackHeight = -Math.min(idx * 2.8, 54);
            const isTopPaper = idx === keepPile.length - 1;
            const alignedRot = Math.max(-1.6, Math.min(1.6, paper.rotation * 0.35));
            const alignedX = Math.max(-2, Math.min(2, paper.offsetX * 0.25));
            const waveDelayMs = Math.round(idx * perPaperDelayMs);

            const baseStyle = {
              transform: `translate3d(${alignedX}px, ${stackHeight}px, 0) rotate(${alignedRot}deg)`,
              zIndex: idx + 2
            } as CSSProperties;

            // 最上段の新規プリント：下からの光ウェーブが頂上に到達した直後にスッと載る
            if (isTopPaper) {
              return (
                <motion.div
                  key={paper.id}
                  initial={{
                    x: alignedX,
                    y: stackHeight - 24,
                    rotate: alignedRot + 3,
                    opacity: 0,
                    scale: 1.07
                  }}
                  animate={{
                    x: alignedX,
                    y: stackHeight,
                    rotate: alignedRot,
                    opacity: 1,
                    scale: 1
                  }}
                  transition={{
                    delay: topLandDelaySec,
                    type: "spring",
                    stiffness: 460,
                    damping: 22
                  }}
                  style={{ zIndex: idx + 2 }}
                  className={`${STACK_SIZE_CLASS[paper.size]} ${STACK_THEME_CLASS[paper.theme]} absolute bottom-6 flex flex-col justify-between overflow-hidden rounded-[3px] border border-[#b9d2c7] p-2 shadow-[0_4px_8px_rgba(24,18,10,0.28)]`}
                >
                  <div className="truncate text-[8px] font-extrabold text-[#234739] sm:text-[9px]">
                    {paper.title}
                  </div>
                  <div className="flex flex-col gap-1 opacity-45">
                    <span className="h-[2.5px] w-full rounded bg-[#5c8575]" />
                    <span className="h-[2.5px] w-5/6 rounded bg-[#5c8575]" />
                    <span className="h-[2.5px] w-2/3 rounded bg-[#5c8575]" />
                    <span className="h-[2.5px] w-1/2 rounded bg-[#5c8575]" />
                  </div>

                  {/* 着地直後に再生される斜め光沢シマー＆整列輪郭フラッシュ */}
                  {keepWaveId > 0 && (
                    <>
                      <span
                        key={`shimmer-${keepWaveId}`}
                        style={{ animationDelay: `${Math.round(topLandDelaySec * 1000) + 55}ms` }}
                        className="animate-keep-shimmer pointer-events-none absolute inset-0"
                      />
                      <span
                        key={`align-frame-${keepWaveId}`}
                        style={{ animationDelay: `${Math.round(topLandDelaySec * 1000) + 40}ms` }}
                        className="animate-keep-align-flash pointer-events-none absolute inset-0 rounded-[3px] ring-2 ring-inset ring-[#34d399]"
                      />
                    </>
                  )}
                </motion.div>
              );
            }

            // 下層に積まれているプリント：一番下(idx=0)から順に光が駆け上がるウェーブ演出
            return (
              <div
                key={paper.id}
                style={baseStyle}
                className={`${STACK_SIZE_CLASS[paper.size]} ${STACK_THEME_CLASS[paper.theme]} absolute bottom-6 flex flex-col justify-between overflow-hidden rounded-[3px] border border-[#b9d2c7] p-2 shadow-[0_4px_8px_rgba(24,18,10,0.28)]`}
              >
                <div className="truncate text-[8px] font-extrabold text-[#234739] sm:text-[9px]">
                  {paper.title}
                </div>
                <div className="flex flex-col gap-1 opacity-45">
                  <span className="h-[2.5px] w-full rounded bg-[#5c8575]" />
                  <span className="h-[2.5px] w-5/6 rounded bg-[#5c8575]" />
                  <span className="h-[2.5px] w-2/3 rounded bg-[#5c8575]" />
                  <span className="h-[2.5px] w-1/2 rounded bg-[#5c8575]" />
                </div>

                {/* 下から上へ順に光るウェーブオーバーレイ */}
                {keepWaveId > 0 && (
                  <span
                    key={`wave-${keepWaveId}-${idx}`}
                    style={{ animationDelay: `${waveDelayMs}ms` }}
                    className="animate-pile-light-up pointer-events-none absolute inset-0 rounded-[3px]"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
