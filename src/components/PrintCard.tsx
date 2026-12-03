import { useRef, useState } from "react";
import type { PrintItem, SortChoice } from "../types/game";

const SWIPE_THRESHOLD = 80;

interface PrintCardProps {
  readonly item: PrintItem;
  readonly disabled: boolean;
  readonly onChoice: (choice: SortChoice) => void;
  readonly onDragDirectionChange: (dir: SortChoice | null) => void;
}

const STAMP_STYLE_MAP = {
  "stamp-red": "text-[#c93b2b] border-[#c93b2b] bg-[#fff5f4]",
  "stamp-blue": "text-[#21618c] border-[#21618c] bg-[#f0f8ff]",
  "stamp-orange": "text-[#d35400] border-[#d35400] bg-[#fff7ed]"
} as const;

/** ドラッグ／スワイプ操作に対応したプリントカードコンポーネント */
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
      className={`paper-shadow ${item.theme} relative flex h-full w-full cursor-grab touch-none flex-col overflow-hidden rounded-md border border-[#d5ccbe] p-4 active:cursor-grabbing`}
    >
      {/* ドラッグ時プレビュースタンプ */}
      <div
        style={{ opacity: trashOpacity }}
        className="pointer-events-none absolute right-4 top-5 z-20 rotate-12 rounded-lg border-4 border-[#d94336] bg-white/90 px-3 py-1 text-xl font-black tracking-wider text-[#d94336]"
      >
        捨てる！
      </div>
      <div
        style={{ opacity: keepOpacity }}
        className="pointer-events-none absolute left-4 top-5 z-20 -rotate-12 rounded-lg border-4 border-[#1f7a5c] bg-white/90 px-3 py-1 text-xl font-black tracking-wider text-[#1f7a5c]"
      >
        保管！
      </div>

      {/* 上部カテゴリ＆スタンプ */}
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold">
        <span className="rounded bg-[#ece8df] px-2 py-0.5 text-[#554f47]">
          {item.category}
        </span>
        {item.stamp && (
          <span
            className={`rounded border-[1.5px] px-1.5 py-0.5 text-[11px] font-black ${STAMP_STYLE_MAP[item.stamp.color]}`}
          >
            {item.stamp.text}
          </span>
        )}
      </div>

      {/* アイコン＆タイトル */}
      <div className="my-1 text-center text-4xl leading-none">{item.icon}</div>
      <h3
        className={`mb-2.5 border-b-2 pb-2 text-center text-lg font-black leading-snug ${
          item.theme === "theme-flyer"
            ? "border-[#f5cba7] text-[#c0392b]"
            : item.theme === "theme-scrap"
              ? "border-[#d8d3ca] italic text-[#666]"
              : "border-[#e6dfd5] text-[#1f1d1b]"
        }`}
      >
        {item.title}
      </h3>

      {/* 日付欄 */}
      {item.dateLabel && item.dateValue && (
        <div className="mb-2.5 rounded-lg border border-[#d7cbb8] bg-[#f8f5ef] px-2.5 py-1.5 text-center text-sm font-extrabold text-[#332e29]">
          {item.dateLabel}：
          <span className="ml-1 text-base text-[#b83227]">
            {item.dateValue}
          </span>
        </div>
      )}

      {/* 本文 */}
      <p className="flex-1 text-sm leading-relaxed text-[#4a4540]">
        {item.body}
      </p>

      {/* 差出人フッター */}
      <div className="mt-2 text-right text-xs text-[#8c857b]">
        {item.footer}
      </div>

      {/* ひっかけ付箋メモ */}
      {item.stickyNote && (
        <div className="sticky-note absolute bottom-3.5 right-3 z-10 w-44 p-2.5 text-xs font-extrabold leading-snug">
          <div className="mb-0.5 text-[10px] text-[#8a6d00]">📌 付箋メモ</div>
          {item.stickyNote}
        </div>
      )}
    </article>
  );
}
