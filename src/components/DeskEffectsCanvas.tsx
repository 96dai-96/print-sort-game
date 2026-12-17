import { useEffect, useRef } from "react";
import type { PrintTheme, SortChoice } from "../types/game";

/** 机上のCanvas演出トリガーイベント */
export interface DeskEffectEvent {
  readonly id: number;
  readonly side: SortChoice;
  readonly theme: PrintTheme;
  readonly isTricky: boolean;
  readonly isFever: boolean;
  readonly isCorrect: boolean;
}

interface DeskEffectsCanvasProps {
  readonly effectEvent: DeskEffectEvent | null;
}

/** シュレッダーから下方向へ勢いよく吐き出される細長い短冊紙片 */
interface ShredStrip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  length: number;
  angle: number;
  spin: number;
  flutterPhase: number;
  flutterSpeed: number;
  color: string;
  life: number;
  maxLife: number;
}

/** 右ファイリングの四隅に輝く鋭い4方向クロススター（丸ドット不使用） */
interface CrossStar {
  x: number;
  y: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

/** 右ファイリング着地時にピシッと収束する整列スナップ枠 */
interface AlignSnapFrame {
  cx: number;
  cy: number;
  w: number;
  h: number;
  life: number;
  maxLife: number;
}

/** スピードライン（風切り線） */
interface WindLine {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  thickness: number;
  color: string;
  life: number;
  maxLife: number;
}

/** ひっかけ見破り時の中央斜め一閃ライン */
interface SlashFlash {
  life: number;
  maxLife: number;
}

const SHRED_PALETTE: Record<PrintTheme, readonly string[]> = {
  "theme-flyer": ["#f25c4d", "#f5b041", "#fff4d6", "#e74c3c", "#fdebd0"],
  "theme-invoice": ["#5dade2", "#d6eaf8", "#ffffff", "#85c1e9", "#ebf5fb"],
  "theme-memo": ["#f7dc6f", "#fcf3cf", "#fffef5", "#f4d03f", "#fef9e7"],
  "theme-official": ["#ffffff", "#eaecee", "#d5d8dc", "#5d6d7e", "#f8f9f9"],
  "theme-scrap": ["#e5e0d8", "#d5cfc5", "#f0eee9", "#b8b0a4", "#faf8f5"]
};

function pickColor(palette: readonly string[]): string {
  const idx = Math.floor(Math.random() * palette.length);
  return palette[idx] ?? "#ffffff";
}

/** 鋭い4方向ダイヤモンドスターを描く */
function drawCrossStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
): void {
  const inner = size * 0.22;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(inner, -inner);
  ctx.lineTo(size, 0);
  ctx.lineTo(inner, inner);
  ctx.lineTo(0, size);
  ctx.lineTo(-inner, inner);
  ctx.lineTo(-size, 0);
  ctx.lineTo(-inner, -inner);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 机の上に重ねる透過Canvasの60fps物理パーティクル層
 * - 左（不要）：シュレッダー投入口から下向き＆微細紙粉が舞うリアルな裁断演出
 * - 右（必要）：ピシッと収束する整列スナップ枠＋四隅の鋭いクロススター（丸粒不使用）
 */
export function DeskEffectsCanvas({ effectEvent }: DeskEffectsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const shredsRef = useRef<ShredStrip[]>([]);
  const starsRef = useRef<CrossStar[]>([]);
  const framesRef = useRef<AlignSnapFrame[]>([]);
  const windsRef = useRef<WindLine[]>([]);
  const slashesRef = useRef<SlashFlash[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      sizeRef.current = { width, height, dpr };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!effectEvent) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { width, height } = sizeRef.current;
    if (width <= 1 || height <= 1) return;

    const isTrash = effectEvent.side === "trash";

    if (isTrash) {
      // 左奥シュレッダー付近：投入口の微細紙片＋下方向へ落ちる細長い短冊リボン
      const originX = Math.max(78, Math.min(width * 0.145, 146));
      const originY = Math.min(height * 0.21, 132);
      const palette = SHRED_PALETTE[effectEvent.theme];

      // 細長い短冊（左右へ少し広がりながら重力でヒラヒラ落ちる）
      for (let i = 0; i < 14; i += 1) {
        shredsRef.current.push({
          x: originX + (Math.random() - 0.5) * 76,
          y: originY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 95,
          vy: 40 + Math.random() * 115,
          width: 2.6 + Math.random() * 1.8,
          length: 16 + Math.random() * 12,
          angle: (Math.random() - 0.5) * 0.6,
          spin: (Math.random() - 0.5) * 5.5,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 8 + Math.random() * 6,
          color: pickColor(palette),
          life: 0,
          maxLife: 0.62 + Math.random() * 0.34
        });
      }

      // 投入口から一瞬だけ跳ねる極小の紙粉（6片）
      for (let i = 0; i < 6; i += 1) {
        shredsRef.current.push({
          x: originX + (Math.random() - 0.5) * 64,
          y: originY - 8,
          vx: (Math.random() - 0.5) * 120,
          vy: -(35 + Math.random() * 65),
          width: 2.2,
          length: 5 + Math.random() * 4,
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 10,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 10,
          color: pickColor(palette),
          life: 0,
          maxLife: 0.36 + Math.random() * 0.16
        });
      }
    } else {
      // 右奥ファイリングトレイ：ピシッと収束する整列スナップ枠＋四隅の鋭いクロススター
      const targetX = width - Math.max(80, Math.min(width * 0.145, 148));
      const targetY = Math.min(height * 0.25, 168);
      const boxW = width < 640 ? 104 : 122;
      const boxH = width < 640 ? 114 : 132;

      framesRef.current.push({
        cx: targetX,
        cy: targetY,
        w: boxW,
        h: boxH,
        life: 0,
        maxLife: 0.3
      });

      // 四隅に鋭いクロススター（丸ドットは一切使わない）
      const corners: readonly (readonly [number, number])[] = [
        [targetX - boxW * 0.52, targetY - boxH * 0.48],
        [targetX + boxW * 0.52, targetY - boxH * 0.48],
        [targetX + boxW * 0.5, targetY + boxH * 0.46],
        [targetX - boxW * 0.5, targetY + boxH * 0.46]
      ];
      corners.forEach(([cx, cy], idx) => {
        starsRef.current.push({
          x: cx,
          y: cy,
          size: idx < 2 ? 12 : 9,
          color: idx % 2 === 0 ? "#ffffff" : "#6ee7b7",
          life: -idx * 0.025,
          maxLife: 0.34
        });
      });

      // 紙がスッと滑り込んだ軌跡の細い風切り線（3本）
      for (let i = 0; i < 3; i += 1) {
        const startX = width * 0.54 + (Math.random() - 0.5) * 32;
        const startY = height * 0.52 + (Math.random() - 0.5) * 48;
        const dx = targetX - startX;
        const dy = targetY - startY;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 820 + Math.random() * 180;
        windsRef.current.push({
          x: startX,
          y: startY,
          vx: (dx / dist) * speed,
          vy: (dy / dist) * speed,
          length: 46 + Math.random() * 26,
          thickness: 1.5,
          color: "rgba(255,255,255,0.85)",
          life: 0,
          maxLife: 0.2
        });
      }
    }

    // FEVER中：仕分け方向へのスピードラインを追加
    if (effectEvent.isFever && effectEvent.isCorrect) {
      const dirX = isTrash ? -1 : 1;
      for (let i = 0; i < 4; i += 1) {
        const speed = 880 + Math.random() * 240;
        windsRef.current.push({
          x: width * 0.5 + (Math.random() - 0.5) * 80,
          y: height * (0.28 + Math.random() * 0.4),
          vx: dirX * speed,
          vy: -(150 + Math.random() * 120),
          length: 56 + Math.random() * 38,
          thickness: 1.8,
          color:
            i % 2 === 0
              ? "rgba(255, 224, 102, 0.85)"
              : "rgba(255, 255, 255, 0.8)",
          life: 0,
          maxLife: 0.2
        });
      }
    }

    // ひっかけ・難問見破り正解：中央斜め一閃ライン
    if (effectEvent.isTricky && effectEvent.isCorrect) {
      slashesRef.current.push({ life: 0, maxLife: 0.3 });
    }

    if (rafIdRef.current !== null) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const { width: w, height: h, dpr } = sizeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // 1. 短冊状の紙くず
      const nextShreds: ShredStrip[] = [];
      for (const p of shredsRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;

        p.vx *= Math.pow(0.32, dt);
        p.vy = p.vy * Math.pow(0.7, dt) + 320 * dt;
        p.flutterPhase += p.flutterSpeed * dt;
        p.x += (p.vx + Math.sin(p.flutterPhase) * 32) * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;

        const progress = p.life / p.maxLife;
        const alpha = progress > 0.68 ? (1 - progress) / 0.32 : 1;
        const flutterScaleX = 0.4 + 0.6 * Math.abs(Math.cos(p.flutterPhase));

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha * 0.94);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(
          (-p.width * flutterScaleX) / 2,
          -p.length / 2,
          p.width * flutterScaleX,
          p.length
        );
        ctx.restore();
        nextShreds.push(p);
      }
      shredsRef.current = nextShreds;

      // 2. 右ファイリング：ピシッと収束するL字コーナー整列枠
      const nextFrames: AlignSnapFrame[] = [];
      for (const f of framesRef.current) {
        f.life += dt;
        if (f.life >= f.maxLife) continue;

        const p = f.life / f.maxLife;
        // 1.18倍から1.00倍へスッと収束してピシッと止まる
        const scale = 1 + (1 - Math.min(1, p * 2.1)) * 0.18;
        const alpha = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
        const hw = (f.w * scale) / 2;
        const hh = (f.h * scale) / 2;
        const cornerLen = 16;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha * 0.92);
        ctx.strokeStyle = "#ecfdf5";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "square";

        const drawCorner = (sx: number, sy: number) => {
          const x = f.cx + sx * hw;
          const y = f.cy + sy * hh;
          ctx.beginPath();
          ctx.moveTo(x - sx * cornerLen, y);
          ctx.lineTo(x, y);
          ctx.lineTo(x, y - sy * cornerLen);
          ctx.stroke();
        };
        drawCorner(-1, -1);
        drawCorner(1, -1);
        drawCorner(1, 1);
        drawCorner(-1, 1);
        ctx.restore();
        nextFrames.push(f);
      }
      framesRef.current = nextFrames;

      // 3. 四隅の鋭いクロススター
      const nextStars: CrossStar[] = [];
      for (const s of starsRef.current) {
        s.life += dt;
        if (s.life >= s.maxLife) continue;
        if (s.life < 0) {
          nextStars.push(s);
          continue;
        }
        const p = s.life / s.maxLife;
        const scale = p < 0.3 ? p / 0.3 : 1 - (p - 0.3) / 0.7;
        drawCrossStar(ctx, s.x, s.y, s.size * scale, s.color, Math.sin((1 - p) * Math.PI * 0.5));
        nextStars.push(s);
      }
      starsRef.current = nextStars;

      // 4. 風切り線
      const nextWinds: WindLine[] = [];
      for (const line of windsRef.current) {
        line.life += dt;
        if (line.life >= line.maxLife) continue;
        line.x += line.vx * dt;
        line.y += line.vy * dt;

        const progress = line.life / line.maxLife;
        const alpha = Math.sin((1 - progress) * Math.PI * 0.5);
        const speed = Math.hypot(line.vx, line.vy) || 1;
        const tailX = line.x - (line.vx / speed) * line.length;
        const tailY = line.y - (line.vy / speed) * line.length;

        const grad = ctx.createLinearGradient(tailX, tailY, line.x, line.y);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(1, line.color);

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = grad;
        ctx.lineWidth = line.thickness;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(line.x, line.y);
        ctx.stroke();
        ctx.restore();
        nextWinds.push(line);
      }
      windsRef.current = nextWinds;

      // 5. ひっかけ見破りの中央斜め一閃ライン
      const nextSlashes: SlashFlash[] = [];
      for (const slash of slashesRef.current) {
        slash.life += dt;
        if (slash.life >= slash.maxLife) continue;
        const progress = slash.life / slash.maxLife;
        const alpha =
          progress < 0.25 ? progress / 0.25 : 1 - (progress - 0.25) / 0.75;
        const cx = w * 0.5;
        const cy = h * 0.44;
        const halfLen = Math.min(w, h) * (0.28 + progress * 0.26);
        const angle = -0.46;
        const dx = Math.cos(angle) * halfLen;
        const dy = Math.sin(angle) * halfLen;

        const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        grad.addColorStop(0, "rgba(255, 215, 102, 0)");
        grad.addColorStop(0.5, "rgba(255, 255, 255, 0.96)");
        grad.addColorStop(1, "rgba(255, 215, 102, 0)");

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = "rgba(255, 209, 102, 0.75)";
        ctx.lineWidth = 8 * (1 - progress * 0.65);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();

        ctx.strokeStyle = grad;
        ctx.lineWidth = 3 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
        ctx.restore();
        nextSlashes.push(slash);
      }
      slashesRef.current = nextSlashes;

      const hasActive =
        shredsRef.current.length > 0 ||
        framesRef.current.length > 0 ||
        starsRef.current.length > 0 ||
        windsRef.current.length > 0 ||
        slashesRef.current.length > 0;

      if (hasActive) {
        rafIdRef.current = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = requestAnimationFrame(step);
  }, [effectEvent]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
    />
  );
}
