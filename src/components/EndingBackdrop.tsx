import type { EndingId } from "../types/game";

interface EndingBackdropProps {
  readonly endingId: EndingId;
}

/**
 * リザルト画面の背面でゆるやかに動き続けるエンディング連動のアンビエント背景
 * 文字の読みやすさを保ちつつ、画面が静的になりすぎない没入感を演出する
 */
export function EndingBackdrop({ endingId }: EndingBackdropProps) {
  if (endingId === "blackout") {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-zinc-950/90">
        <div
          className="absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35"
          style={{
            background:
              "radial-gradient(circle, rgba(254,240,138,0.8) 0%, rgba(254,240,138,0) 70%)",
            animation: "ending-flashlight 4.5s ease-in-out infinite"
          }}
        />
      </div>
    );
  }

  if (endingId === "shredder" || endingId === "avalanche") {
    const pieces = [8, 20, 34, 48, 62, 76, 88];
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {pieces.map((left, idx) => (
          <span
            key={left}
            style={{
              left: `${left}%`,
              animation: `ambient-paper-fall ${6 + (idx % 3) * 1.8}s linear ${idx * 0.7}s infinite`
            }}
            className={`absolute -top-8 rounded-xs bg-white/65 shadow-xs ${
              endingId === "shredder" ? "h-7 w-1.5" : "h-9 w-7 border border-stone-300/60"
            }`}
          />
        ))}
      </div>
    );
  }

  if (endingId === "perfect" || endingId === "hawkeye") {
    const sparkles = [12, 26, 42, 58, 74, 86];
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-20 -top-20 h-[120%] w-64 rotate-12 bg-amber-200/15 blur-2xl" />
        {sparkles.map((left, idx) => (
          <span
            key={left}
            style={{
              left: `${left}%`,
              animation: `ambient-float-up ${5 + (idx % 3) * 1.5}s ease-in-out ${idx * 0.6}s infinite`
            }}
            className="absolute bottom-0 h-2.5 w-2.5 rounded-full bg-amber-300/60 blur-[1px]"
          />
        ))}
      </div>
    );
  }

  if (endingId === "explosion") {
    const colors = ["bg-rose-300/50", "bg-amber-300/50", "bg-sky-300/50", "bg-emerald-300/50"];
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {[10, 28, 52, 72, 88].map((left, idx) => (
          <span
            key={left}
            style={{
              left: `${left}%`,
              animation: `ambient-paper-fall ${7 + idx}s linear ${idx * 0.9}s infinite`
            }}
            className={`absolute -top-8 h-6 w-8 rotate-12 rounded-xs ${colors[idx % colors.length] ?? "bg-amber-300/50"}`}
          />
        ))}
      </div>
    );
  }

  if (endingId === "minimalist") {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {[22, 48, 74].map((top, idx) => (
          <span
            key={top}
            style={{
              top: `${top}%`,
              animation: `ending-wind-sweep ${3.6 + idx * 0.8}s linear ${idx * 0.9}s infinite`
            }}
            className="absolute left-0 h-0.5 w-32 rounded-full bg-white/35"
          />
        ))}
      </div>
    );
  }

  return null;
}
