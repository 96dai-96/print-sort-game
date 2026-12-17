import { useEffect, useState, type CSSProperties } from "react";
import type { PaperSize, PrintTheme, SortChoice } from "../types/game";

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

/** 直近の仕分け着地イベント（シュレッダー吸い込み・右紙束ピシッと整列のトリガー） */
export interface SortBackdropEvent {
  readonly id: number;
  readonly side: SortChoice;
  readonly theme?: PrintTheme;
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

/** シュレッダーに吸い込まれる紙＆窓内短冊のテーマ配色 */
const SHRED_THEME_COLORS: Record<
  PrintTheme,
  { readonly sheet: string; readonly accent: string; readonly strips: readonly [string, string, string] }
> = {
  "theme-official": {
    sheet: "#ffffff",
    accent: "#34495e",
    strips: ["#ffffff", "#e2e8f0", "#cbd5e1"]
  },
  "theme-invoice": {
    sheet: "#f0f9ff",
    accent: "#2471a3",
    strips: ["#f0f9ff", "#bae6fd", "#7dd3fc"]
  },
  "theme-flyer": {
    sheet: "#fffbeb",
    accent: "#dc2626",
    strips: ["#fca5a5", "#fde68a", "#fff7ed"]
  },
  "theme-memo": {
    sheet: "#fefce8",
    accent: "#ca8a04",
    strips: ["#fef08a", "#fef9c3", "#fde047"]
  },
  "theme-scrap": {
    sheet: "#f5f5f4",
    accent: "#78716c",
    strips: ["#f5f5f4", "#e7e5e4", "#d6d3d1"]
  }
};

/**
 * 木目テーブルの奥側（左右）に
 * - 左奥：紙が実際にスリットへ吸い込まれ、窓内に短冊が降り積もる卓上シュレッダー（不要）
 * - 右奥：デスクファイルベース上にピシッと整列して四隅が光る3Dプリント紙束（必要）
 * を配置する背景リアクションレイヤー
 */
export function SortedPilesBackdrop({
  trashPile,
  keepPile,
  trashTotal,
  keepTotal,
  activeTrash,
  activeKeep,
  lastSortEvent = null
}: SortedPilesBackdropProps) {
  const [shredPulse, setShredPulse] = useState(0);
  const [lastShredTheme, setLastShredTheme] = useState<PrintTheme>("theme-official");
  const [keepPulse, setKeepPulse] = useState(0);

  useEffect(() => {
    if (!lastSortEvent) return;
    if (lastSortEvent.side === "trash") {
      setShredPulse((n) => n + 1);
      if (lastSortEvent.theme) {
        setLastShredTheme(lastSortEvent.theme);
      }
    } else {
      setKeepPulse((n) => n + 1);
    }
  }, [lastSortEvent]);

  const shredVibrateClass =
    shredPulse === 0
      ? ""
      : shredPulse % 2 === 1
        ? "animate-shredder-vibrate-a"
        : "animate-shredder-vibrate-b";

  const shredLedClass =
    shredPulse === 0
      ? ""
      : shredPulse % 2 === 1
        ? "animate-shredder-led-a"
        : "animate-shredder-led-b";

  const keepBounceClass =
    keepPulse === 0
      ? ""
      : keepPulse % 2 === 1
        ? "animate-keep-bounce-a"
        : "animate-keep-bounce-b";

  const shredPalette = SHRED_THEME_COLORS[lastShredTheme];
  // ダストボックス窓内の裁断くずのかさ（枚数に応じて0%〜92%まで上昇）
  const shredFillPercent = Math.min(92, trashTotal * 5);

  return (
    <div
      aria-hidden="true"
      className="desk-3d-stage pointer-events-none absolute inset-x-0 top-0 z-0 h-[270px] overflow-visible sm:h-[300px]"
    >
      {/* テーブルの奥の縁ライン（奥行き感を演出） */}
      <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#4a3119]/35 to-transparent" />

      {/* =========================================================
          左奥：卓上シュレッダー（不要）
          ========================================================= */}
      <div className="absolute left-[3%] top-2.5 flex h-[230px] w-[144px] flex-col items-center justify-end sm:left-[5%] sm:top-3 sm:h-[255px] sm:w-[174px] md:left-[7%]">
        {/* テーブル上の落ち影 */}
        <div className="absolute bottom-3 h-8 w-[128px] rounded-full bg-[#3a220c]/36 blur-[6px] sm:w-[152px]" />

        {/* 卓上シュレッダー本体 */}
        <div
          className={`${shredVibrateClass} relative z-20 mb-4 flex w-[128px] flex-col rounded-t-[14px] rounded-b-[10px] border border-[#525860] bg-gradient-to-b from-[#464c54] via-[#353b42] to-[#262b31] shadow-[0_12px_22px_rgba(24,14,6,0.46),inset_0_1px_0_rgba(255,255,255,0.22)] transition-transform duration-150 sm:w-[152px] ${
            activeTrash ? "scale-[1.04] ring-2 ring-[#e55347]/80" : ""
          }`}
        >
          {/* 投入口に吸い込まれていく紙の先端アニメーション（裁断ごとに発火） */}
          {shredPulse > 0 && (
            <div
              key={`feed-${shredPulse}`}
              className="pointer-events-none absolute -top-11 left-1/2 z-30 h-14 w-[76%] -translate-x-1/2 overflow-hidden"
            >
              <div
                style={{
                  backgroundColor: shredPalette.sheet,
                  borderTopColor: shredPalette.accent
                }}
                className="animate-shred-paper-feed mx-auto flex h-12 w-full flex-col justify-between rounded-t-[2px] border border-b-0 border-stone-300 border-t-[4px] p-1.5 shadow-md"
              >
                <span className="h-[2.5px] w-4/5 rounded bg-stone-400/70" />
                <span className="h-[2px] w-full rounded bg-stone-300/80" />
                <span className="h-[2px] w-3/4 rounded bg-stone-300/80" />
              </div>
            </div>
          )}

          {/* 上部ヘッドユニット：不要ラベル・電源LED・投入口スリット */}
          <div className="relative flex flex-col gap-1.5 rounded-t-[13px] border-b-2 border-[#1b1f24] bg-gradient-to-b from-[#555c66] to-[#3c424a] px-2.5 pb-2 pt-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5">
                <span className="rounded-[3px] bg-[#c93b2b] px-1.5 py-0.5 text-[11px] font-black tracking-widest text-white shadow-xs sm:text-xs">
                  不要
                </span>
                <span className="text-[9px] font-bold text-[#d2d7de]">
                  ← / A
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span
                  className={`${shredLedClass} h-2.5 w-2.5 rounded-full border border-[#14532d] bg-[#22c55e] shadow-[0_0_6px_rgba(34,197,94,0.85)]`}
                />
              </div>
            </div>

            {/* 細長い黒い投入口スリット（内部に金属カッター刃のギザギザ） */}
            <div className="relative mx-auto flex h-3.5 w-full items-center justify-center overflow-hidden rounded-[3px] border border-[#1a1d21] bg-[#0a0c0e] shadow-[inset_0_2px_5px_rgba(0,0,0,0.98)]">
              <div
                className="h-[2px] w-[90%] opacity-65"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, #94a3b8 0px, #94a3b8 4px, transparent 4px, transparent 7px)"
                }}
              />
              {(activeTrash || shredPulse > 0) && (
                <div
                  key={`slit-${shredPulse}`}
                  className={`${
                    shredPulse > 0 ? "animate-shredder-slit-flash" : "opacity-55"
                  } pointer-events-none absolute inset-0 rounded-[3px] bg-gradient-to-r from-transparent via-[#fca5a5]/55 to-transparent`}
                />
              )}
            </div>

            <div className="flex items-center justify-between text-[9px] font-bold text-[#c0c6ce]">
              <span className="tracking-wider opacity-80">SHREDDER</span>
              <span className="tabular-nums text-[#f1f5f9]">
                {trashTotal}枚裁断
              </span>
            </div>
          </div>

          {/* 下部：半透明のダストボックス窓（上から細断リボンが降り注ぎ、底に溜まる） */}
          <div className="relative h-[98px] w-full overflow-hidden rounded-b-[9px] bg-[#1e2329] p-2 sm:h-[114px]">
            <div className="relative h-full w-full overflow-hidden rounded-[6px] border border-[#5a626d]/65 bg-gradient-to-b from-[#252b33]/90 to-[#161a20]/95 shadow-[inset_0_3px_8px_rgba(0,0,0,0.6)]">
              {/* 裁断直後に窓の上部からザーッと降り注ぐ細長い短冊リボン（8本） */}
              {shredPulse > 0 && (
                <div
                  key={`cascade-${shredPulse}`}
                  className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
                >
                  {[8, 19, 30, 42, 54, 66, 77, 87].map((leftPct, i) => (
                    <span
                      key={leftPct}
                      style={{
                        left: `${leftPct}%`,
                        backgroundColor:
                          shredPalette.strips[i % shredPalette.strips.length],
                        animationDelay: `${(i % 4) * 28}ms`
                      }}
                      className="animate-shred-ribbon-drop absolute -top-2 h-9 w-[3.5px] rounded-[1px] shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
                    />
                  ))}
                </div>
              )}

              {/* 溜まった裁断くずのかさ（波形の上辺＋高密度の短冊重なり） */}
              <div
                style={{ height: `${shredFillPercent}%` }}
                className="absolute inset-x-0 bottom-0 overflow-hidden bg-gradient-to-t from-[#d6d0c6]/95 via-[#e7e2d9]/90 to-[#f5f2ec]/80 transition-[height] duration-300 ease-out"
              >
                {/* 細断くずの細かな縦縞テクスチャ */}
                <div
                  className="absolute inset-0 opacity-35"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(108deg, rgba(100,116,139,0.28) 0px, rgba(100,116,139,0.28) 2px, transparent 2px, transparent 6px)"
                  }}
                />
                {trashPile.map((paper, idx) => {
                  const palette = SHRED_THEME_COLORS[paper.theme].strips;
                  const baseBottom = Math.min(
                    84,
                    (idx / Math.max(1, trashPile.length)) * 86
                  );
                  return (
                    <div key={paper.id} className="pointer-events-none">
                      {[0, 1, 2].map((sub) => {
                        const left = ((idx * 31 + sub * 37 + 5) % 88) + 2;
                        const rot = ((idx * 23 + sub * 41) % 54) - 27;
                        return (
                          <span
                            key={sub}
                            style={{
                              left: `${left}%`,
                              bottom: `${Math.max(0, baseBottom - sub * 5)}%`,
                              backgroundColor: palette[sub],
                              transform: `rotate(${rot}deg)`
                            }}
                            className="absolute h-6 w-[3px] rounded-[1px] opacity-95 shadow-[0_1px_1px_rgba(0,0,0,0.22)]"
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* 窓の目盛り線 */}
              <div className="pointer-events-none absolute inset-y-2 right-1.5 z-20 flex flex-col justify-between opacity-35">
                <span className="h-[1px] w-2 bg-white" />
                <span className="h-[1px] w-1.5 bg-white" />
                <span className="h-[1px] w-2 bg-white" />
              </div>

              {/* 半透明アクリル窓のガラス反射 */}
              <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-br from-white/18 via-transparent to-black/25" />
              <div className="pointer-events-none absolute -left-3 top-0 z-20 h-full w-6 -skew-x-12 bg-white/12" />
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          右奥：ピシッと揃うファイリングベース＆必要プリント紙束
          ========================================================= */}
      <div className="absolute right-[3%] top-2.5 flex h-[230px] w-[144px] flex-col items-center justify-end sm:right-[5%] sm:top-3 sm:h-[255px] sm:w-[174px] md:right-[7%]">
        {/* 紙束の上部（奥側）に置かれた「必要」の紙札 */}
        <div
          className={`absolute top-0 z-40 flex min-w-[94px] rotate-1 flex-col items-center rounded-[2px] border border-[#d6c9b4] bg-[#fffdf7] px-3 py-1 shadow-[0_4px_8px_rgba(40,24,10,0.26),0_1px_0_#c9baa2] transition-transform duration-150 sm:min-w-[116px] sm:px-4 ${
            activeKeep ? "scale-110 ring-2 ring-[#1f7a5c]/80" : ""
          }`}
        >
          <span className="absolute -top-1.5 h-2.5 w-8 -rotate-1 bg-[#cde3d8]/90 shadow-2xs" />
          <span className="text-base font-black tracking-widest text-[#1f7a5c] sm:text-lg">
            必要
          </span>
          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#7c7267]">
            <span>→ / D</span>
            <span>·</span>
            <span className="tabular-nums">{keepTotal}枚</span>
          </div>
        </div>

        {/* 右奥の書類トレイ／バインダーベース（紙が収まる枠を明確化） */}
        <div
          className={`desk-3d-tray absolute bottom-3.5 h-[126px] w-[116px] rounded-[6px] border-2 border-[#165943]/80 bg-gradient-to-b from-[#1d6e53]/85 to-[#134c39]/95 shadow-[0_8px_16px_rgba(24,14,6,0.34),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-150 sm:h-[144px] sm:w-[136px] ${
            activeKeep ? "ring-2 ring-[#6ee7b7]/80 brightness-110" : ""
          }`}
        >
          {/* トレイ内側のガイドコーナー線 */}
          <div className="absolute inset-2 rounded-[3px] border border-dashed border-[#a7f3d0]/35" />
        </div>

        {/* 積み上がった必要プリント（整列スナップ＋着地バウンド＋四隅コーナー発光） */}
        <div
          className={`${keepBounceClass} relative flex h-full w-full items-end justify-center`}
        >
          {keepPile.map((paper, idx) => {
            const stackHeight = -Math.min(idx * 2.8, 54);
            const isTopPaper = idx === keepPile.length - 1;
            // 綺麗に揃って積まれるよう角度と横ブレを極小化
            const alignedRot = Math.max(-1.6, Math.min(1.6, paper.rotation * 0.35));
            const alignedX = Math.max(-2, Math.min(2, paper.offsetX * 0.25));
            const style = {
              "--pile-x": `${alignedX}px`,
              "--pile-y": `${stackHeight}px`,
              "--pile-rot": `${alignedRot}deg`,
              zIndex: idx + 2
            } as CSSProperties;

            return (
              <div
                key={paper.id}
                style={style}
                className={`animate-paper-drop-keep-3d ${STACK_SIZE_CLASS[paper.size]} ${STACK_THEME_CLASS[paper.theme]} absolute bottom-6 flex flex-col justify-between overflow-hidden rounded-[3px] border border-[#b9d2c7] p-2 shadow-[0_4px_8px_rgba(24,18,10,0.28)]`}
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

                {/* ピシッと揃った瞬間の斜め白光沢ライン＋四隅コーナー整列フラッシュ */}
                {isTopPaper && keepPulse > 0 && (
                  <>
                    <span
                      key={`shimmer-${keepPulse}`}
                      className="animate-keep-shimmer pointer-events-none absolute inset-0"
                    />
                    <span
                      key={`align-frame-${keepPulse}`}
                      className="animate-keep-align-flash pointer-events-none absolute inset-0 rounded-[3px] ring-2 ring-inset ring-[#34d399]"
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
