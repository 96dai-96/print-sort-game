import { useEffect, useRef, useState } from "react";
import type { SortChoice } from "../types/game";

const START_SWIPE_THRESHOLD = 48;

export type CoverExitDirection = "left" | "right" | "up";

interface CoverPrintCardProps {
  readonly localHighscore: number;
  /** 下部ボタンやキーボード操作から外部トリガーされた飛散方向 */
  readonly externalExitDir: CoverExitDirection | null;
  readonly onStartTrigger: (dir: CoverExitDirection) => void;
  readonly onDragDirectionChange: (dir: SortChoice | null) => void;
}

/**
 * 起動直後に机のプリント山の一番上に乗っている「表紙プリント（ルールカード）」
 * スワイプまたはタップした方向へめくれ飛ぶアニメーションとともにゲームが始まる
 */
export function CoverPrintCard({
  localHighscore,
  externalExitDir,
  onStartTrigger,
  onDragDirectionChange
}: CoverPrintCardProps) {
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exitDir, setExitDir] = useState<CoverExitDirection | null>(null);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);

  // 外部（ボタン・キーボード）からの開始指示にも飛散アニメーションを同期
  useEffect(() => {
    if (externalExitDir && !exitDir) {
      setExitDir(externalExitDir);
    }
  }, [externalExitDir, exitDir]);

  const activeExitDir = exitDir ?? externalExitDir;

  const fireStart = (dir: CoverExitDirection) => {
    if (activeExitDir) return;
    setExitDir(dir);
    onStartTrigger(dir);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (activeExitDir) return;
    setIsDragging(true);
    movedRef.current = false;
    startPointRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isDragging || !startPointRef.current || activeExitDir) return;
    const dx = e.clientX - startPointRef.current.x;
    const dy = (e.clientY - startPointRef.current.y) * 0.25;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      movedRef.current = true;
    }
    setDragOffset({ x: dx, y: dy });

    if (dx < -12) {
      onDragDirectionChange("trash");
    } else if (dx > 12) {
      onDragDirectionChange("keep");
    } else {
      onDragDirectionChange(null);
    }
  };

  const handlePointerEnd = () => {
    if (!isDragging || activeExitDir) return;
    const finalX = dragOffset.x;
    const wasTap = !movedRef.current;
    setIsDragging(false);
    startPointRef.current = null;
    onDragDirectionChange(null);

    if (finalX <= -START_SWIPE_THRESHOLD) {
      fireStart("left");
    } else if (finalX >= START_SWIPE_THRESHOLD) {
      fireStart("right");
    } else if (wasTap) {
      fireStart("up");
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  // ドラッグ中 or 飛散中の transform・opacity を計算
  let transformStyle = `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.06}deg)`;
  let opacityStyle = 1;

  if (activeExitDir === "left") {
    transformStyle = "translate3d(-480px, -45px, 0) rotate(-26deg) scale(0.92)";
    opacityStyle = 0;
  } else if (activeExitDir === "right") {
    transformStyle = "translate3d(480px, -45px, 0) rotate(26deg) scale(0.92)";
    opacityStyle = 0;
  } else if (activeExitDir === "up") {
    transformStyle = "translate3d(60px, -360px, 0) rotate(12deg) scale(0.9)";
    opacityStyle = 0;
  }

  const swipeRatio = Math.min(Math.abs(dragOffset.x) / START_SWIPE_THRESHOLD, 1);

  return (
    <article
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{
        transform: transformStyle,
        opacity: opacityStyle,
        transition: isDragging
          ? "none"
          : "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease"
      }}
      className={`paper-shadow relative flex w-[300px] max-w-[92vw] cursor-grab touch-none flex-col items-center rounded-[5px] border border-[#d6c9b4] border-t-[8px] border-t-[#2d8f6d] bg-[#fffdf8] px-5 py-5 text-center active:cursor-grabbing sm:w-[330px] sm:py-6 ${
        activeExitDir ? "pointer-events-none" : ""
      }`}
    >
      {/* スワイプ時の開始スタンププレビュー */}
      <div
        style={{ opacity: dragOffset.x < -10 ? swipeRatio : 0 }}
        className="pointer-events-none absolute right-3 top-4 z-20 rotate-12 rounded-lg border-4 border-[#e69d24] bg-white/90 px-2.5 py-0.5 text-base font-black tracking-wider text-[#d35400]"
      >
        START!
      </div>
      <div
        style={{ opacity: dragOffset.x > 10 ? swipeRatio : 0 }}
        className="pointer-events-none absolute left-3 top-4 z-20 -rotate-12 rounded-lg border-4 border-[#1f7a5c] bg-white/90 px-2.5 py-0.5 text-base font-black tracking-wider text-[#1f7a5c]"
      >
        START!
      </div>

      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#e69d24] px-3 py-0.5 text-[11px] font-black tracking-wider text-white shadow-xs">
        <span>⏱ 60秒タイムアタック</span>
      </div>

      {/* ゲームロゴ */}
      <h1 className="mb-2 text-[26px] font-black leading-tight tracking-tight text-[#2b241d] sm:text-[30px]">
        <span className="mb-0.5 block text-xs font-extrabold tracking-widest text-[#d94336]">
          カオスな机を片付けろ！
        </span>
        プリント仕分け
        <br />
        大作戦！
        <span className="ml-0.5 text-sm font-bold text-[#787168]">（仮）</span>
      </h1>

      {/* 1行ルール */}
      <p className="mb-4 text-xs font-bold leading-relaxed text-[#5c554d]">
        <strong className="text-[#c93b2b]">← 不要</strong> ／{" "}
        <strong className="text-[#1f7a5c]">必要 →</strong> に素早く仕分けろ！
        <br />
        <span className="text-[11px] font-semibold text-[#787168]">
          期限切れ・支払済・付箋メモの罠に注意
        </span>
      </p>

      {/* 自己ベスト */}
      {localHighscore > 0 && (
        <div className="mb-4 inline-flex items-baseline gap-1.5 rounded-lg border border-dashed border-[#c9baa2] bg-[#faf5eb] px-3 py-1 text-xs font-bold text-[#6b655e]">
          <span>BEST</span>
          <strong className="text-lg font-black tabular-nums text-[#2b241d]">
            {localHighscore.toLocaleString()}
          </strong>
          <span>pt</span>
        </div>
      )}

      {/* ゼロ摩擦の即時開始アクション誘導 */}
      <div className="w-full rounded-xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-4 py-3 text-base font-black text-white shadow-[0_4px_0_#14533e]">
        タップ または スワイプで開始！
      </div>

      <div className="mt-2.5 flex w-full items-center justify-between text-[10.5px] font-extrabold text-[#787168]">
        <span className="animate-pulse text-[#c93b2b]">◀ 左スワイプ / A</span>
        <span>Space / Enter</span>
        <span className="animate-pulse text-[#1f7a5c]">右スワイプ / D ▶</span>
      </div>
    </article>
  );
}
