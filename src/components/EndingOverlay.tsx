import { useEffect } from "react";
import { soundEngine } from "../domain/sound";
import type { EndingId, EndingInfo } from "../types/game";

interface EndingOverlayProps {
  readonly ending: EndingInfo;
  readonly isNew: boolean;
  readonly discoveredCount: number;
  readonly totalCount: number;
  readonly onComplete: () => void;
}

/** エンディング別の専用 Web Audio SE を合成再生する */
function playEndingJingle(id: EndingId): void {
  const ctx = soundEngine.ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const playTone = (
    freq: number,
    endFreq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + startOffset;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  };

  if (id === "blackout") {
    // 電源が落ちる「ブツン…」音
    playTone(280, 36, 0, 0.42, "sawtooth", 0.16);
    playTone(140, 28, 0.04, 0.38, "triangle", 0.14);
    return;
  }

  if (id === "shredder" || id === "avalanche") {
    // 激しい裁断音／雪崩のノイズバースト
    const len = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      const pulse = id === "shredder" ? (Math.sin(i * 0.09) > 0 ? 1 : 0.3) : 1;
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) * pulse;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(id === "shredder" ? 1300 : 520, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    return;
  }

  if (id === "explosion") {
    // 破裂音
    playTone(180, 34, 0, 0.35, "sawtooth", 0.2);
    playTone(520, 120, 0.05, 0.25, "square", 0.1);
    return;
  }

  if (id === "minimalist") {
    // 風がヒューッと吹き抜ける音
    playTone(620, 260, 0, 0.55, "sine", 0.12);
    playTone(920, 420, 0.1, 0.45, "sine", 0.08);
    return;
  }

  if (id === "hoarder") {
    // 重低音のドスン・ドスン
    playTone(130, 55, 0, 0.22, "triangle", 0.2);
    playTone(115, 48, 0.22, 0.28, "triangle", 0.22);
    return;
  }

  if (id === "hawkeye" || id === "perfect") {
    // 華やかな上昇ファンファーレ
    const notes =
      id === "perfect"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [587.33, 880, 1174.66, 1567.98];
    notes.forEach((f, idx) => {
      playTone(f, f, idx * 0.075, 0.26, "triangle", 0.14);
    });
    return;
  }

  // standard: 軽やかなクリア音
  [523.25, 659.25, 783.99].forEach((f, idx) => {
    playTone(f, f, idx * 0.09, 0.24, "sine", 0.14);
  });
}

/** エンディング別の机上ミニ劇ビジュアルを描画する */
function EndingSceneVisual({ id }: { readonly id: EndingId }) {
  switch (id) {
    case "blackout":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-black">
          {/* 懐中電灯の揺れるスポット光 */}
          <div
            className="h-36 w-36 rounded-full opacity-90 transition-transform"
            style={{
              background:
                "radial-gradient(circle, rgba(254,240,138,0.92) 0%, rgba(254,240,138,0.28) 52%, rgba(0,0,0,0) 74%)",
              animation: "ending-flashlight 2.2s ease-in-out infinite"
            }}
          />
          <div className="pointer-events-none absolute flex flex-col items-center">
            <div className="rotate-[-8deg] rounded border border-amber-200/70 bg-amber-50/90 px-3 py-1.5 text-xs font-black text-stone-900 shadow-lg">
              ⚡ 電気料金 払込票（細断済）
            </div>
            <div className="mt-2 text-2xl">🔦</div>
          </div>
        </div>
      );

    case "shredder":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-rose-950 to-stone-900">
          {["確定申告", "領収書", "契約書", "請求書", "通知票", "原本"].map((word, idx) => (
            <div
              key={word}
              style={{
                left: `${12 + idx * 14}%`,
                animation: `ending-shred-fly 1.5s ease-out ${idx * 0.08}s infinite`
              }}
              className="absolute bottom-2 rounded-sm border border-stone-300 bg-white/95 px-1.5 py-2 text-[10px] font-black text-rose-800 shadow"
            >
              {word}
            </div>
          ))}
          <div className="z-10 rounded-xl border border-rose-400/50 bg-black/55 px-4 py-2 text-center backdrop-blur-xs">
            <div className="text-3xl">🌀✂️</div>
            <div className="text-[11px] font-black tracking-wider text-rose-200">
              SHREDDER OVERDRIVE!!
            </div>
          </div>
        </div>
      );

    case "explosion":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-orange-900 via-amber-900 to-stone-900">
          {[
            { label: "🍕ピザ半額", pos: "left-6 top-4 -rotate-12 bg-rose-100 text-rose-800" },
            { label: "🍜替玉無料", pos: "right-6 top-5 rotate-12 bg-amber-100 text-amber-900" },
            { label: "💧水漏れ24h", pos: "left-8 bottom-4 rotate-6 bg-sky-100 text-sky-900" },
            { label: "🔮開運石", pos: "right-8 bottom-5 -rotate-6 bg-purple-100 text-purple-900" }
          ].map((flyer) => (
            <div
              key={flyer.label}
              className={`absolute rounded border border-white/70 px-2 py-1 text-[11px] font-black shadow-md ${flyer.pos}`}
              style={{ animation: "ending-pop-burst 0.55s cubic-bezier(0.16, 1, 0.3, 1) both" }}
            >
              {flyer.label}
            </div>
          ))}
          <div className="z-10 text-center" style={{ animation: "ending-pop-burst 0.45s ease-out both" }}>
            <div className="text-4xl">💥📁</div>
            <div className="mt-1 text-xs font-black text-amber-200">パンパンで破裂！</div>
          </div>
        </div>
      );

    case "hoarder":
      return (
        <div className="relative flex h-44 w-full items-end justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-amber-950 to-stone-900 pb-3">
          <div
            className="flex flex-col items-center"
            style={{ animation: "ending-tower-sway 1.6s ease-in-out infinite" }}
          >
            <div className="mb-1 text-2xl">📦</div>
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                style={{ transform: `translateX(${(i % 2 === 0 ? -1 : 1) * 4}px)` }}
                className="h-3 w-36 rounded-xs border border-stone-400 bg-[#fffdf7] shadow-xs"
              />
            ))}
          </div>
        </div>
      );

    case "minimalist":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-r from-sky-900 via-slate-800 to-sky-950">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                top: `${28 + i * 24}%`,
                animation: `ending-wind-sweep 1.2s linear ${i * 0.25}s infinite`
              }}
              className="absolute left-0 h-0.5 w-28 rounded-full bg-sky-200/70"
            />
          ))}
          <div className="z-10 text-center">
            <div className="text-4xl">🌪️🍃</div>
            <div className="mt-1 text-xs font-black text-sky-200">机の上が真っ白に…</div>
          </div>
        </div>
      );

    case "hawkeye":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900">
          <div className="flex flex-wrap justify-center gap-2 px-6">
            {["期限切れ ✓", "支払済 ✓", "見本 ✓", "付箋メモ ✓"].map((tag, idx) => (
              <span
                key={tag}
                style={{ animation: `ending-pop-burst 0.4s ease-out ${idx * 0.12}s both` }}
                className="rounded-full border border-emerald-300/70 bg-emerald-500/25 px-3 py-1 text-xs font-black text-emerald-100"
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="pointer-events-none absolute right-5 top-3 text-3xl">🔎✨</div>
        </div>
      );

    case "perfect":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 via-yellow-600 to-amber-800">
          {/* 朝日の斜め光 */}
          <div className="pointer-events-none absolute -left-8 -top-8 h-64 w-28 rotate-12 bg-white/20 blur-md" />
          <div className="pointer-events-none absolute right-10 -top-8 h-64 w-16 rotate-12 bg-white/15 blur-md" />
          <div className="z-10 text-center" style={{ animation: "ending-pop-burst 0.5s ease-out both" }}>
            <div className="text-5xl">☕✨</div>
            <div className="mt-1.5 rounded-full bg-white/25 px-3 py-0.5 text-xs font-black text-white backdrop-blur-xs">
              PERFECT DESK!
            </div>
          </div>
        </div>
      );

    case "avalanche":
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              style={{
                left: `${10 + idx * 12}%`,
                animation: `ending-avalanche-drop 0.9s ease-in ${idx * 0.08}s both`
              }}
              className="absolute top-0 h-16 w-14 rounded-xs border border-stone-400 bg-[#fffdf7] shadow-md"
            />
          ))}
          <div className="z-10 rounded-xl bg-black/55 px-4 py-2 text-center backdrop-blur-xs">
            <div className="text-3xl">📄🌊</div>
            <div className="text-xs font-black text-slate-200">プリントの雪崩発生！</div>
          </div>
        </div>
      );

    case "standard":
    default:
      return (
        <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-stone-700 via-amber-900/80 to-stone-900">
          <div className="z-10 text-center" style={{ animation: "ending-pop-burst 0.5s ease-out both" }}>
            <div className="text-4xl">☕📝</div>
            <div className="mt-1 text-xs font-black text-amber-100">ひと段落つきました</div>
          </div>
        </div>
      );
  }
}

/** ゲーム終了直後（または図鑑再生時）に表示するマルチエンディング・ショート演出オーバーレイ */
export function EndingOverlay({
  ending,
  isNew,
  discoveredCount,
  totalCount,
  onComplete
}: EndingOverlayProps) {
  useEffect(() => {
    playEndingJingle(ending.id);
    const durationMs = isNew ? 2900 : 2200;
    const timer = window.setTimeout(onComplete, durationMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [ending.id, isNew, onComplete]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ending.name}
      onClick={onComplete}
      className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-white/20 bg-[#1e1915] p-5 text-white shadow-2xl">
        <div className="mb-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            {isNew && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-[#2b241d]">
                NEW!
              </span>
            )}
            <span className="font-bold text-white/75">
              発見エンド {discoveredCount} / {totalCount}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onComplete();
            }}
            className="cursor-pointer rounded-full bg-white/15 px-3 py-1 text-[11px] font-black text-white hover:bg-white/25"
          >
            スキップ ▸
          </button>
        </div>

        <EndingSceneVisual id={ending.id} />

        <div className="mt-4 text-center">
          <div className="text-xs font-extrabold tracking-widest text-amber-300">
            {ending.subtitle}
          </div>
          <h2 className="mt-1 text-2xl font-black">
            {ending.icon} {ending.name}
          </h2>
          <p className="mt-2 text-xs font-bold leading-relaxed text-white/85">
            {ending.aftermath}
          </p>
        </div>

        {/* 自動進行バー */}
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full bg-amber-400"
            style={{
              animation: `ending-progress ${isNew ? 2.9 : 2.2}s linear forwards`
            }}
          />
        </div>
      </div>
    </div>
  );
}
