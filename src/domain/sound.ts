import type { SortChoice } from "../types/game";

// Web Audio API を用いた外部アセット不要のマルチレイヤーサウンドエンジン

type AudioContextConstructor = typeof AudioContext;

/** ヨナ抜き（ペンタトニック）上昇音階（C5〜A6）：連続正解でも不協和音にならない */
const PENTATONIC_FREQS: readonly number[] = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0 // A6
];

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  /** サウンド有効状態を取得する */
  public isEnabled(): boolean {
    return this.enabled;
  }

  /** サウンドのON/OFFを切り替える */
  public setEnabled(value: boolean): void {
    this.enabled = value;
  }

  /** ユーザー操作後に AudioContext を初期化・再開する */
  public ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** 紙スウォッシュやシュレッダー音に使うホワイトノイズバッファを遅延生成する */
  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * 3層合成の仕分け正解音
   * - 層1：紙スウォッシュ（ホワイトノイズ＋バンドパス）
   * - 層2：左右リアクション（trash=シュレッダー裁断連打 / keep=紙束に揃う低音アタック）
   * - 層3：ペンタトニック上昇ベル音（＋ひっかけ見破り時は倍音チャイム追加）
   */
  public playSortSuccess(
    side: SortChoice,
    combo: number,
    isTricky: boolean
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuffer = this.getNoiseBuffer(ctx);

    // 層1：紙が滑る「シュッ」音（ホワイトノイズ＋バンドパスフィルタ）
    {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.setValueAtTime(1.3, now);
      filter.frequency.setValueAtTime(side === "trash" ? 1300 : 1600, now);
      filter.frequency.exponentialRampToValueAtTime(
        side === "trash" ? 2300 : 2900,
        now + 0.065
      );

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.08);
    }

    // 層2：左右リアクション音
    if (side === "trash") {
      // シュレッダー裁断音：粒状のフィルタノイズを4連打（「ザクザクッ」感）
      const burstCount = 4;
      for (let i = 0; i < burstCount; i += 1) {
        const t = now + 0.025 + i * 0.028;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.setValueAtTime(2.4, t);
        filter.frequency.setValueAtTime(1900 + i * 260, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.12 - i * 0.015, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(t, (i * 0.05) % 0.25, 0.028);
      }

      // 卓上シュレッダーの軽いモーター駆動感（低音三角波をごく短く）
      const motorOsc = ctx.createOscillator();
      const motorGain = ctx.createGain();
      motorOsc.type = "triangle";
      motorOsc.frequency.setValueAtTime(108, now + 0.02);
      motorOsc.frequency.linearRampToValueAtTime(84, now + 0.14);
      motorGain.gain.setValueAtTime(0.05, now + 0.02);
      motorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      motorOsc.connect(motorGain);
      motorGain.connect(ctx.destination);
      motorOsc.start(now + 0.02);
      motorOsc.stop(now + 0.16);
    } else {
      // 必要ファイリング音：紙束にピシッと揃う心地よい低音アタック（「トンッ」）
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      const t = now + 0.022;
      thudOsc.type = "sine";
      thudOsc.frequency.setValueAtTime(210, t);
      thudOsc.frequency.exponentialRampToValueAtTime(76, t + 0.075);

      thudGain.gain.setValueAtTime(0.18, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

      thudOsc.connect(thudGain);
      thudGain.connect(ctx.destination);
      thudOsc.start(t);
      thudOsc.stop(t + 0.1);
    }

    // 層3：ペンタトニック上昇ベル音
    {
      const noteIdx = Math.min(
        Math.max(combo - 1, 0),
        PENTATONIC_FREQS.length - 1
      );
      const freq = PENTATONIC_FREQS[noteIdx] ?? 523.25;
      const t = now + 0.015;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);

      // 澄んだベルのきらめきを出す2倍音
      const overtone = ctx.createOscillator();
      const overtoneGain = ctx.createGain();
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, t);
      overtoneGain.gain.setValueAtTime(0.032, t);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      overtone.connect(overtoneGain);
      overtoneGain.connect(ctx.destination);
      overtone.start(t);
      overtone.stop(t + 0.12);
    }

    // ひっかけ・難問見破り時のきらびやかな2音倍音チャイム
    if (isTricky) {
      const chimeNotes: readonly number[] = [1318.51, 1975.53]; // E6 -> B6
      chimeNotes.forEach((freq, i) => {
        const t = now + 0.045 + i * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.27);
      });
    }
  }

  /** 残り5秒カウントダウン用の静かなチック音 */
  public playTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.03);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** 正解音（後方互換：コンボに応じてピッチが上昇する） */
  public playCorrect(combo: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const semitoneBoost = Math.min(combo, 12) * 0.5;
    const baseFreq = 587.33 * Math.pow(2, semitoneBoost / 12);

    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.08);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** 不正解音（低めのブザー） */
  public playWrong(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.linearRampToValueAtTime(115, now + 0.22);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** フィーバー突入ジングル */
  public playFever(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.055;

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** タイムアップ音 */
  public playFinish(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [659.25, 587.33, 523.25, 783.99];
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.1;

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }
}

export const soundEngine = new SoundEngine();
