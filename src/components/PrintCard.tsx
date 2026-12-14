import { useRef, useState } from "react";
import type { PaperSize, PrintItem, SortChoice } from "../types/game";
import { PrintVisual } from "./PrintVisual";

const SWIPE_THRESHOLD = 80;

interface PrintCardProps {
  readonly item: PrintItem;
  readonly disabled: boolean;
  readonly onChoice: (choice: SortChoice) => void;
  readonly onDragDirectionChange: (dir: SortChoice | null) => void;
}

/**
 * 紙種別ごとのリアルなサイズ定義
 * 固定高さ(h-)ではなく min-h- + h-auto を使うことで、文量が多いカードでも文字見切れを防ぐ
 */
const PAPER_SIZE_CLASS: Record<PaperSize, string> = {
  a4: "w-[295px] sm:w-[320px] min-h-[320px] rounded-[4px] px-4 py-3",
  flyer: "w-[315px] sm:w-[350px] min-h-[290px] rounded-[3px] px-4 py-3",
  slip: "w-[315px] sm:w-[355px] min-h-[240px] rounded-[4px] px-4 py-2.5",
  receipt:
    "w-[232px] sm:w-[252px] min-h-[310px] rounded-[2px] px-3.5 py-3 font-mono",
  memo: "w-[265px] sm:w-[290px] min-h-[235px] rounded-[3px] px-4 py-2.5"
};

/** ドラッグ／スワイプ操作に対応した実物風プリントカードコンポーネント */
export function PrintCard({
  item,
  disabled,
  onChoice,
  onDragDirectionChange
}: PrintCardProps) {
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (disabled) return;
    setIsDragging(true);
    startPointRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isDragging || !startPointRef.current) return;
    const dx = e.clientX - startPointRef.current.x;
    const dy = (e.clientY - startPointRef.current.y) * 0.25;
    setDragOffset({ x: dx, y: dy });

    if (dx < -15) {
      onDragDirectionChange("trash");
    } else if (dx > 15) {
      onDragDirectionChange("keep");
    } else {
      onDragDirectionChange(null);
    }
  };

  const handlePointerEnd = () => {
    if (!isDragging) return;
    const finalX = dragOffset.x;
    setIsDragging(false);
    startPointRef.current = null;
    onDragDirectionChange(null);

    if (finalX <= -SWIPE_THRESHOLD) {
      onChoice("trash");
    } else if (finalX >= SWIPE_THRESHOLD) {
      onChoice("keep");
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const ratio = Math.min(Math.abs(dragOffset.x) / SWIPE_THRESHOLD, 1);
  const trashOpacity = dragOffset.x < -10 ? ratio : 0;
  const keepOpacity = dragOffset.x > 10 ? ratio : 0;
  const rotate = dragOffset.x * 0.06;

  const isReceipt = item.size === "receipt";
  const isFlyer = item.theme === "theme-flyer";
  const isScrap = item.theme === "theme-scrap";

  return (
    <article
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{
        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${rotate}deg)`,
        transition: isDragging
          ? "none"
          : "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)"
      }}
      className={`paper-shadow ${item.theme} ${PAPER_SIZE_CLASS[item.size]} relative flex h-auto max-w-[94vw] cursor-grab touch-none flex-col border border-[#d5ccbe] active:cursor-grabbing`}
    >
      {/* ドラッグ時プレビュースタンプ（操作中のみ出現） */}
      <div
        style={{ opacity: trashOpacity }}
        className="pointer-events-none absolute right-3 top-4 z-20 rotate-12 rounded-lg border-4 border-[#d94336] bg-white/90 px-2.5 py-0.5 text-lg font-black tracking-wider text-[#d94336]"
      >
        捨てる！
      </div>
      <div
        style={{ opacity: keepOpacity }}
        className="pointer-events-none absolute left-3 top-4 z-20 -rotate-12 rounded-lg border-4 border-[#1f7a5c] bg-white/90 px-2.5 py-0.5 text-lg font-black tracking-wider text-[#1f7a5c]"
      >
        保管！
      </div>

      {/* 印刷ミスを示す手書き風の大きなバツ線と赤ペンメモ書き */}
      {item.fadedPrint && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <svg
            viewBox="0 0 240 300"
            className="h-full w-full opacity-55"
            aria-hidden="true"
          >
            <path
              d="M32 54 Q124 148 212 248"
              fill="none"
              stroke="#c93b2b"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M206 58 Q116 154 36 250"
              fill="none"
              stroke="#c93b2b"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute -rotate-6 rounded border-2 border-[#c93b2b] bg-white/90 px-3 py-1 text-center shadow-xs">
            <div className="text-xs font-black tracking-wider text-[#c93b2b]">
              × 印刷ミス
            </div>
            <div className="text-[10px] font-bold text-[#a12a1e]">
              トナー切れ・再印刷済
            </div>
          </div>
        </div>
      )}

      {/* 紙面本文エリア（トナー切れ表現時は右半分が徐々にかすれる） */}
      <div
        className="flex flex-1 flex-col"
        style={
          item.fadedPrint
            ? {
                WebkitMaskImage:
                  "linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0.06) 100%)",
                maskImage:
                  "linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0.06) 100%)"
              }
            : undefined
        }
      >
        {/* 文書右上の発行元・番号等の控えめなメタ情報 */}
        {item.headerMeta && (
          <div className="mb-1 text-right text-[10px] font-medium tracking-wide text-[#6b655e]">
            {item.headerMeta}
          </div>
        )}

        {/* 文書タイトル */}
        <h3
          className={`mb-2 pb-1.5 leading-snug ${
            isReceipt
              ? "border-b border-dashed border-[#9e978e] text-center text-sm font-bold tracking-widest text-[#2b241d]"
              : isFlyer
                ? "border-b-2 border-[#f5cba7] text-center text-[14.5px] font-black text-[#b83227]"
                : isScrap
                  ? "border-b border-[#d5cfc5] text-left text-sm font-bold italic text-[#555]"
                  : "border-b border-[#cfc7ba] text-center text-[14.5px] font-bold tracking-wide text-[#1f1d1b]"
          }`}
        >
          {item.title}
        </h3>

        {/* チラシ系はタイトル直下に写真＋POPを配置して本物のチラシレイアウトにする */}
        {item.visual?.kind === "coupon-box" && (
          <PrintVisual visual={item.visual} />
        )}

        {/* 書類内の要項・明細行 */}
        {item.metaLines.length > 0 && (
          <div
            className={`mb-2 flex flex-col gap-0.5 text-[11px] leading-snug ${
              isReceipt
                ? "border-b border-dashed border-[#9e978e] pb-1.5 text-[#2c2a29]"
                : "rounded bg-[#f7f4ee]/90 px-2.5 py-1.5 font-semibold text-[#332e29]"
            }`}
          >
            {item.metaLines.map((line, idx) => (
              <div key={idx} className="break-words">
                {line}
              </div>
            ))}
          </div>
        )}

        {/* 本文段落（複数行） */}
        <div
          className={`flex flex-col gap-1 text-[#3c3834] ${
            isReceipt
              ? "text-[10.5px] leading-[1.4]"
              : "text-[11px] leading-[1.45]"
          }`}
        >
          {item.bodyLines.map((paragraph, idx) => (
            <p key={idx} className="break-words whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>

        {/* 図・表・記入欄・バーコード等の実物パーツ（チラシ以外） */}
        {item.visual && item.visual.kind !== "coupon-box" && (
          <PrintVisual visual={item.visual} />
        )}
      </div>

      {/* ひっかけ用の黄色い付箋メモ（本文の下に配置し絶対に重ならないようにする） */}
      {item.stickyNote && (
        <div className="sticky-note mt-2 w-52 max-w-full shrink-0 self-end whitespace-pre-line p-2 text-[11px] font-extrabold leading-snug">
          <div className="mb-0.5 text-[9.5px] text-[#8a6d00]">📌 付箋メモ</div>
          {item.stickyNote}
        </div>
      )}

      {/* 差出人・発行元フッター */}
      <div
        className={`mt-2 shrink-0 pt-1.5 text-[10px] text-[#787168] ${
          isReceipt
            ? "border-t border-dashed border-[#9e978e] text-center"
            : "border-t border-[#ece6dc] text-right"
        }`}
      >
        {item.footer}
      </div>
    </article>
  );
}
