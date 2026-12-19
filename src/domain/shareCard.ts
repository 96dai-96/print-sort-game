import type { EndingInfo, GameRank, GameResult } from "../types/game";
import { ENDING_CATALOG } from "./ending";
import { calculateAccuracy, calculateRank } from "./judge";
import { determinePlayerTitle, SHARE_APP_URL, SHARE_HASHTAG } from "./share";

/** 結果カード画像のサイズ（OGP / X共有推奨 1200×630） */
export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;

const RANK_COLORS: Record<
  GameRank,
  { readonly bg: string; readonly ring: string; readonly text: string }
> = {
  S: { bg: "#f5c542", ring: "#c28b0e", text: "#3a2300" },
  A: { bg: "#1f7a5c", ring: "#14533e", text: "#ffffff" },
  B: { bg: "#2980b9", ring: "#1c5a85", text: "#ffffff" },
  C: { bg: "#7f8c8d", ring: "#5a6566", text: "#ffffff" }
};

/** 角丸矩形のパスを描く */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** 日本語テキストを指定幅で折り返して最大 maxLines 行描画する */
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): void {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = "";

  for (const ch of chars) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) break;
    } else {
      current = next;
    }
  }
  if (lines.length < maxLines && current.length > 0) {
    lines.push(current);
  }

  lines.forEach((line, idx) => {
    const isLastOverflow =
      idx === maxLines - 1 &&
      lines.join("").length < chars.length &&
      line.length > 1;
    const display = isLastOverflow ? `${line.slice(0, -1)}…` : line;
    ctx.fillText(display, x, y + idx * lineHeight);
  });
}

/**
 * 1200×630 の「片付け報告書」結果カード Canvas を生成する
 */
export function renderResultCardCanvas(
  result: GameResult,
  pickedMistake: string | null,
  playerName?: string,
  ending?: EndingInfo,
  discoveredCount?: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D コンテキストを初期化できませんでした。");
  }

  const fontBase =
    '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif';
  const { rank, comment } = calculateRank(result.score);
  const { title, badge } = determinePlayerTitle(result);
  const accuracy = calculateAccuracy(result.correctCount, result.totalSorted);
  const rankPalette = RANK_COLORS[rank];

  // 1. 木目テーブル風背景
  const bgGrad = ctx.createLinearGradient(0, 0, 0, SHARE_CARD_HEIGHT);
  bgGrad.addColorStop(0, "#c89f74");
  bgGrad.addColorStop(0.5, "#d8b68f");
  bgGrad.addColorStop(1, "#b88e64");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // 微細な木目ライン
  ctx.strokeStyle = "rgba(92, 58, 28, 0.08)";
  ctx.lineWidth = 2;
  for (let y = 16; y < SHARE_CARD_HEIGHT; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(SHARE_CARD_WIDTH, y);
    ctx.stroke();
  }

  // 2. 報告書カード本体（クリーム紙）
  const cardX = 48;
  const cardY = 36;
  const cardW = SHARE_CARD_WIDTH - 96;
  const cardH = SHARE_CARD_HEIGHT - 72;

  ctx.save();
  ctx.shadowColor = "rgba(32, 18, 8, 0.32)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = "#fffdf9";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#dfd4c3";
  ctx.stroke();

  // カード上部アクセント帯
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.clip();
  ctx.fillStyle = "#1f7a5c";
  ctx.fillRect(cardX, cardY, cardW, 14);
  ctx.restore();

  // 3. ヘッダー行
  ctx.fillStyle = "#6b655e";
  ctx.font = `700 22px ${fontBase}`;
  ctx.fillText("プリント仕分け大作戦！ — 公式片付け報告書", cardX + 42, cardY + 62);

  const today = new Date();
  const dateLabel = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;
  const rightHeader = playerName ? `${playerName} / ${dateLabel}` : dateLabel;
  ctx.textAlign = "right";
  ctx.fillStyle = "#8a8177";
  ctx.font = `700 20px ${fontBase}`;
  ctx.fillText(rightHeader, cardX + cardW - 42, cardY + 62);
  ctx.textAlign = "left";

  // 仕切り線
  ctx.strokeStyle = "#e8dfd2";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 42, cardY + 80);
  ctx.lineTo(cardX + cardW - 42, cardY + 80);
  ctx.stroke();

  // 4. 称号バッジ＆称号名 ＋ マルチエンディング結末バッジ
  drawRoundedRect(ctx, cardX + 42, cardY + 98, 176, 36, 18);
  ctx.fillStyle = "#2b241d";
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 18px ${fontBase}`;
  ctx.textAlign = "center";
  ctx.fillText(badge, cardX + 42 + 88, cardY + 122);
  ctx.textAlign = "left";

  ctx.fillStyle = "#2b241d";
  ctx.font = `900 30px ${fontBase}`;
  ctx.fillText(`「${title}」`, cardX + 230, cardY + 127);

  if (ending) {
    const endingLabel = `${ending.icon} ${ending.name}${
      typeof discoveredCount === "number"
        ? ` (${discoveredCount}/${ENDING_CATALOG.length})`
        : ""
    }`;
    ctx.font = `800 19px ${fontBase}`;
    const pillW = Math.min(430, ctx.measureText(endingLabel).width + 36);
    const pillX = cardX + cardW - 42 - pillW;
    drawRoundedRect(ctx, pillX, cardY + 96, pillW, 40, 20);
    ctx.fillStyle = "#2b241d";
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.textAlign = "center";
    ctx.fillText(endingLabel, pillX + pillW / 2, cardY + 123);
    ctx.textAlign = "left";
  }

  // 5. メインスコア＆ランク円
  const heroY = cardY + 158;
  drawRoundedRect(ctx, cardX + 42, heroY, cardW - 84, 152, 20);
  ctx.fillStyle = "#f7f3ec";
  ctx.fill();

  // ランク円
  const rankCx = cardX + 132;
  const rankCy = heroY + 76;
  ctx.beginPath();
  ctx.arc(rankCx, rankCy, 56, 0, Math.PI * 2);
  ctx.fillStyle = rankPalette.bg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = rankPalette.ring;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = rankPalette.text;
  ctx.font = `800 15px ${fontBase}`;
  ctx.fillText("RANK", rankCx, rankCy - 18);
  ctx.font = `900 58px ${fontBase}`;
  ctx.fillText(rank, rankCx, rankCy + 34);
  ctx.textAlign = "left";

  // スコア＆講評
  ctx.fillStyle = "#2b241d";
  ctx.font = `900 68px ${fontBase}`;
  const scoreStr = result.score.toLocaleString();
  ctx.fillText(scoreStr, cardX + 220, heroY + 86);
  const scoreWidth = ctx.measureText(scoreStr).width;
  ctx.fillStyle = "#6b655e";
  ctx.font = `800 28px ${fontBase}`;
  ctx.fillText("pt", cardX + 232 + scoreWidth, heroY + 84);

  ctx.fillStyle = "#4d453d";
  ctx.font = `700 22px ${fontBase}`;
  ctx.fillText(comment, cardX + 220, heroY + 128);

  // 6. 戦績4マス
  const statsY = heroY + 170;
  const statGap = 18;
  const statW = (cardW - 84 - statGap * 3) / 4;
  const statH = 92;
  const statItems = [
    { label: "仕分け枚数", value: `${result.totalSorted}枚` },
    { label: "正確率", value: `${accuracy}%` },
    { label: "最大コンボ", value: `${result.maxCombo}` },
    { label: "見破り / ミス", value: `${result.trickyCorrectCount} / ${result.mistakeCount}` }
  ] as const;

  statItems.forEach((item, idx) => {
    const sx = cardX + 42 + idx * (statW + statGap);
    drawRoundedRect(ctx, sx, statsY, statW, statH, 14);
    ctx.fillStyle = "#faf7f2";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#e6ddd0";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#787067";
    ctx.font = `700 18px ${fontBase}`;
    ctx.fillText(item.label, sx + statW / 2, statsY + 32);

    ctx.fillStyle = "#2b241d";
    ctx.font = `900 32px ${fontBase}`;
    ctx.fillText(item.value, sx + statW / 2, statsY + 74);
  });
  ctx.textAlign = "left";

  // 7. やらかし / 結末後日談 / 0枚ガイドボックス
  const noteY = statsY + 108;
  const noteH = 74;
  drawRoundedRect(ctx, cardX + 42, noteY, cardW - 84, noteH, 14);
  if (pickedMistake) {
    ctx.fillStyle = "#fdecea";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#f5c2be";
    ctx.stroke();

    ctx.fillStyle = "#c93b2b";
    ctx.font = `900 18px ${fontBase}`;
    ctx.fillText("😱 今日のやらかしピックアップ", cardX + 62, noteY + 28);

    ctx.fillStyle = "#5c1c16";
    ctx.font = `700 20px ${fontBase}`;
    drawWrappedText(ctx, pickedMistake, cardX + 62, noteY + 57, cardW - 124, 24, 1);
  } else if (result.totalSorted === 0) {
    ctx.fillStyle = "#f5f0e6";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#dfd4c3";
    ctx.stroke();

    ctx.fillStyle = "#5c5248";
    ctx.font = `900 20px ${fontBase}`;
    ctx.fillText(
      "📄 60秒で机のプリント仕分けに挑戦！次は1枚でも多く仕分けよう！",
      cardX + 62,
      noteY + 45
    );
  } else if (ending) {
    ctx.fillStyle = "#eef8f3";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#b7dfc9";
    ctx.stroke();

    ctx.fillStyle = "#1f7a5c";
    ctx.font = `900 18px ${fontBase}`;
    ctx.fillText(`✨ ノーミス達成！｜${ending.icon} ${ending.name}`, cardX + 62, noteY + 28);

    ctx.fillStyle = "#18523e";
    ctx.font = `700 20px ${fontBase}`;
    drawWrappedText(ctx, ending.aftermath, cardX + 62, noteY + 57, cardW - 124, 24, 1);
  } else {
    ctx.fillStyle = "#eef8f3";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#b7dfc9";
    ctx.stroke();

    ctx.fillStyle = "#1f7a5c";
    ctx.font = `900 22px ${fontBase}`;
    ctx.fillText(
      "✨ ノーミス達成！1枚の間違いもなく完璧に仕分け切りました！",
      cardX + 62,
      noteY + 46
    );
  }

  // 8. フッター
  ctx.fillStyle = "#8a8177";
  ctx.font = `700 17px ${fontBase}`;
  ctx.fillText(SHARE_HASHTAG, cardX + 42, cardY + cardH - 16);
  ctx.textAlign = "right";
  ctx.fillText(SHARE_APP_URL, cardX + cardW - 42, cardY + cardH - 16);
  ctx.textAlign = "left";

  return canvas;
}

/** Canvas を PNG Blob に変換する */
function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("PNG 画像の生成に失敗しました。"));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}

/**
 * 結果報告書カードを PNG 画像として共有（Web Share API 対応時）またはダウンロードする
 */
export async function downloadOrShareResultCard(
  result: GameResult,
  pickedMistake: string | null,
  playerName?: string,
  ending?: EndingInfo,
  discoveredCount?: number
): Promise<"shared" | "downloaded" | "cancelled"> {
  const canvas = renderResultCardCanvas(
    result,
    pickedMistake,
    playerName,
    ending,
    discoveredCount
  );
  const blob = await canvasToPngBlob(canvas);
  const fileName = `print-sort-report-${result.score}pt.png`;

  // Web Share API（ファイル共有対応ブラウザ）を優先試行
  if (typeof File !== "undefined" && typeof navigator !== "undefined") {
    const file = new File([blob], fileName, { type: "image/png" });
    if (
      typeof navigator.canShare === "function" &&
      typeof navigator.share === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: "プリント仕分け大作戦！片付け報告書",
          text: `${SHARE_HASHTAG} ${SHARE_APP_URL}`
        });
        return "shared";
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return "cancelled";
        }
        // 共有が利用できなかった場合は通常ダウンロードにフォールバック
      }
    }
  }

  // 通常ダウンロード
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
