import { useEffect, useRef } from "react";
import type { PrintTheme } from "../types/game";

/** シュレッダー窓内へ紙くずを降らせるトリガーイベント */
export interface ShredBinEvent {
  readonly id: number;
  readonly theme: PrintTheme;
}

interface ShredderBinCanvasProps {
  readonly shredEvent: ShredBinEvent | null;
}

/** 落下中の1本の細断短冊 */
interface BinStrip {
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
  delay: number;
  color: string;
  inkColor: string;
  hasInk: boolean;
  bend: number;
  /** 山の表面で1回ふわっと跳ね返る余地（枚数が増えても動きが活き活きする） */
  bouncesLeft: number;
}

/** 紙テーマごとの短冊カラー＆印字インク色 */
const BIN_THEME_PALETTE: Record<
  PrintTheme,
  { readonly paper: readonly string[]; readonly ink: string }
> = {
  "theme-official": {
    paper: ["#ffffff", "#f8fafc", "#f1f5f9", "#e2e8f0"],
    ink: "rgba(52, 73, 94, 0.35)"
  },
  "theme-invoice": {
    paper: ["#f0f9ff", "#e0f2fe", "#ffffff", "#bae6fd"],
    ink: "rgba(36, 113, 163, 0.38)"
  },
  "theme-flyer": {
    paper: ["#fecaca", "#fde68a", "#fff7ed", "#fca5a5", "#ffffff"],
    ink: "rgba(217, 56, 41, 0.4)"
  },
  "theme-memo": {
    paper: ["#fef08a", "#fef9c3", "#fde047", "#fffef5"],
    ink: "rgba(161, 98, 7, 0.35)"
  },
  "theme-scrap": {
    paper: ["#f5f5f4", "#e7e5e4", "#d6d3d1", "#fafaf9"],
    ink: "rgba(87, 83, 78, 0.32)"
  }
};

const HEIGHT_COLS = 18;

function pickOne<T>(list: readonly T[]): T {
  const idx = Math.floor(Math.random() * list.length);
  return list[idx] ?? list[0]!;
}

/** 少しカーブした短冊紙片（印字切れ端付き）を1本描画する */
function drawStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  length: number,
  angle: number,
  color: string,
  inkColor: string,
  hasInk: boolean,
  bend: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // 影（重なり立体感）
  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  ctx.beginPath();
  ctx.moveTo(-width / 2 + 0.8, -length / 2 + 1);
  ctx.quadraticCurveTo(bend + 0.8, 1, -width / 2 + 0.8, length / 2 + 1);
  ctx.lineTo(width / 2 + 0.8, length / 2 + 1);
  ctx.quadraticCurveTo(bend + width + 0.8, 1, width / 2 + 0.8, -length / 2 + 1);
  ctx.closePath();
  ctx.fill();

  // 短冊本体
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-width / 2, -length / 2);
  ctx.quadraticCurveTo(bend, 0, -width / 2, length / 2);
  ctx.lineTo(width / 2, length / 2);
  ctx.quadraticCurveTo(bend + width, 0, width / 2, -length / 2);
  ctx.closePath();
  ctx.fill();

  // 印刷文字の切れ端風ライン
  if (hasInk) {
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-width * 0.25, -length * 0.2);
    ctx.lineTo(width * 0.25, -length * 0.15);
    ctx.moveTo(-width * 0.25, length * 0.12);
    ctx.lineTo(width * 0.25, length * 0.16);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * シュレッダーのダストボックス窓専用 60fps 物理落下＆山形堆積 Canvas
 * - オフスクリーンCanvasへ焼き込むため何十枚裁断しても底の紙片が消えない
 * - 上部32%の落下空間を常時確保＋着地時のふわっとバウンス＋満杯時の微圧縮により、
 *   枚数が増えても最後まで勢いよく降り積もるリッチな見た目を維持する
 */
export function ShredderBinCanvas({ shredEvent }: ShredderBinCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bakedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const fallingRef = useRef<BinStrip[]>([]);
  const heightMapRef = useRef<number[]>(Array.from({ length: HEIGHT_COLS }, () => 0));
  const shredCountRef = useRef<number>(0);

  const renderAll = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width: w, height: h, dpr } = sizeRef.current;
    if (w <= 1 || h <= 1) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. オフスクリーンへ焼き込み済みの堆積山を一括転送
    const baked = bakedCanvasRef.current;
    if (baked && baked.width > 0 && baked.height > 0) {
      ctx.drawImage(baked, 0, 0, w, h);
    }

    // 2. 現在降ってきている＆山の表面でふわっと跳ねている短冊を描画
    for (const f of fallingRef.current) {
      if (f.delay > 0) continue;
      const flutterWidth = f.width * (0.55 + 0.45 * Math.abs(Math.cos(f.flutterPhase)));
      drawStrip(
        ctx,
        f.x,
        f.y,
        flutterWidth,
        f.length,
        f.angle,
        f.color,
        f.inkColor,
        f.hasInk,
        f.bend
      );
    }
  };

  /** 山が上限付近まで溜まった際、自重で下へごくわずかに押し固める（新しい紙片が乗る余地を維持） */
  const compactBakedPile = () => {
    const baked = bakedCanvasRef.current;
    if (!baked || baked.width <= 0 || baked.height <= 0) return;
    const { dpr } = sizeRef.current;
    const shiftPx = Math.max(1, Math.round(1.6 * dpr));

    const temp = document.createElement("canvas");
    temp.width = baked.width;
    temp.height = baked.height;
    const tempCtx = temp.getContext("2d");
    const bakedCtx = baked.getContext("2d");
    if (!tempCtx || !bakedCtx) return;

    tempCtx.drawImage(baked, 0, 0);
    bakedCtx.setTransform(1, 0, 0, 1, 0, 0);
    bakedCtx.clearRect(0, 0, baked.width, baked.height);
    // 底面側へわずかに押し下げて重ね描き（底の紙片は消えず密度だけ増す）
    bakedCtx.drawImage(temp, 0, shiftPx);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const pixelW = Math.round(width * dpr);
      const pixelH = Math.round(height * dpr);

      const prevBaked = bakedCanvasRef.current;
      const nextBaked = document.createElement("canvas");
      nextBaked.width = pixelW;
      nextBaked.height = pixelH;
      const nextBakedCtx = nextBaked.getContext("2d");
      if (nextBakedCtx && prevBaked && prevBaked.width > 0 && prevBaked.height > 0) {
        nextBakedCtx.drawImage(prevBaked, 0, 0, pixelW, pixelH);
      }
      bakedCanvasRef.current = nextBaked;

      sizeRef.current = { width, height, dpr };
      canvas.width = pixelW;
      canvas.height = pixelH;
      renderAll();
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
    if (!shredEvent) return;
    const { width: w, height: h } = sizeRef.current;
    if (w <= 1 || h <= 1) return;

    shredCountRef.current += 1;
    const hMap = heightMapRef.current;
    const maxPileHeight = h * 0.68;

    // すでに山が高くなっている場合は、1枚裁断ごとに下層をわずかに圧縮して上部に新鮮な余白を保つ
    const peakHeight = Math.max(...hMap);
    if (peakHeight >= maxPileHeight * 0.92) {
      compactBakedPile();
      for (let i = 0; i < hMap.length; i += 1) {
        hMap[i] = Math.max(0, (hMap[i] ?? 0) - 1.4);
      }
    }

    const palette = BIN_THEME_PALETTE[shredEvent.theme];
    // 枚数が増えても勢いが落ちないよう 18〜22 本の短冊をカッター直下から降らせる
    const count = Math.min(22, 18 + Math.floor(shredCountRef.current / 8));
    for (let i = 0; i < count; i += 1) {
      const bias = (Math.random() + Math.random()) / 2;
      const spawnX = w * (0.07 + bias * 0.86);
      fallingRef.current.push({
        x: spawnX,
        y: -4 - Math.random() * 8,
        vx: (Math.random() - 0.5) * 34,
        vy: 56 + Math.random() * 68,
        width: 3.3 + Math.random() * 1.4,
        length: 16 + Math.random() * 10,
        angle: (Math.random() - 0.5) * 0.7,
        spin: (Math.random() - 0.5) * 4.8,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterSpeed: 7 + Math.random() * 5,
        delay: (i / count) * 0.17 + Math.random() * 0.025,
        color: pickOne(palette.paper),
        inkColor: palette.ink,
        hasInk: Math.random() < 0.58,
        bend: (Math.random() - 0.5) * 3.4,
        bouncesLeft: Math.random() < 0.45 ? 1 : 0
      });
    }

    if (rafIdRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const { width: cw, height: ch, dpr } = sizeRef.current;
      const cols = heightMapRef.current;
      const capHeight = ch * 0.68;
      const bakedCtx = bakedCanvasRef.current?.getContext("2d") ?? null;
      const nextFalling: BinStrip[] = [];

      for (const f of fallingRef.current) {
        if (f.delay > 0) {
          f.delay -= dt;
          nextFalling.push(f);
          continue;
        }

        f.flutterPhase += f.flutterSpeed * dt;
        f.vx *= Math.pow(0.45, dt);
        f.vy = Math.min(250, f.vy + 275 * dt);
        f.x += (f.vx + Math.sin(f.flutterPhase) * 26) * dt;
        f.y += f.vy * dt;
        f.angle += f.spin * dt;

        if (f.x < 5) {
          f.x = 5;
          f.vx = Math.abs(f.vx) * 0.5;
        } else if (f.x > cw - 5) {
          f.x = cw - 5;
          f.vx = -Math.abs(f.vx) * 0.5;
        }

        const colIdx = Math.max(
          0,
          Math.min(HEIGHT_COLS - 1, Math.floor((f.x / cw) * HEIGHT_COLS))
        );
        const pileTopY = ch - 4 - (cols[colIdx] ?? 0);

        if (f.y >= pileTopY) {
          // 最初の接触時、約45%の短冊が山の表面でふわっと1回跳ね返って動きをリッチにする
          if (f.bouncesLeft > 0) {
            f.bouncesLeft -= 1;
            f.y = pileTopY - 1;
            f.vy = -(36 + Math.random() * 44);
            f.vx += (Math.random() - 0.5) * 65;
            f.spin = (Math.random() - 0.5) * 8;
            nextFalling.push(f);
            continue;
          }

          // 着地した短冊をオフスクリーンCanvasへ焼き込む
          const settledY = Math.max(ch * 0.28, pileTopY - Math.random() * 2.5);
          const restAngle = (Math.random() - 0.5) * 2.4;
          if (bakedCtx) {
            bakedCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawStrip(
              bakedCtx,
              f.x,
              settledY,
              f.width,
              f.length,
              restAngle,
              f.color,
              f.inkColor,
              f.hasInk,
              f.bend
            );
          }

          // 30〜40枚かけてじっくり綺麗に山が育つ上昇ペース
          const centerAdd = 1.1;
          const sideAdd = 0.55;
          cols[colIdx] = Math.min(capHeight, (cols[colIdx] ?? 0) + centerAdd);
          if (colIdx > 0) {
            cols[colIdx - 1] = Math.min(
              capHeight,
              (cols[colIdx - 1] ?? 0) + sideAdd
            );
          }
          if (colIdx < HEIGHT_COLS - 1) {
            cols[colIdx + 1] = Math.min(
              capHeight,
              (cols[colIdx + 1] ?? 0) + sideAdd
            );
          }
        } else {
          nextFalling.push(f);
        }
      }

      fallingRef.current = nextFalling;
      renderAll();

      if (fallingRef.current.length > 0) {
        rafIdRef.current = requestAnimationFrame(step);
      } else {
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = requestAnimationFrame(step);
  }, [shredEvent]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
