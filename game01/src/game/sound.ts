// Web Audio API로 합성하는 효과음 (외부 음원 파일 없음)

type Wave = OscillatorType;

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last = new Map<string, number>();
  private muted = false;
  private readonly volume = 0.35;

  /** 사용자 입력(클릭/키) 안에서 호출해야 브라우저가 소리를 허용합니다. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
  }

  private ready(name: string, minGapMs: number) {
    if (!this.ctx || !this.master || this.muted) return false;
    const now = performance.now();
    if (now - (this.last.get(name) ?? 0) < minGapMs) return false;
    this.last.set(name, now);
    return true;
  }

  private tone(f0: number, f1: number, dur: number, type: Wave, vol: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, f0: number, f1: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  shot(power: number) {
    if (!this.ready("shot", 75)) return;
    this.tone(1000 + power * 120, 420, 0.06, "square", 0.05 + power * 0.01);
  }

  bombDrop() {
    if (!this.ready("bomb", 100)) return;
    this.tone(700, 160, 0.45, "triangle", 0.18);
  }

  hit() {
    if (!this.ready("hit", 40)) return;
    this.tone(1500, 900, 0.035, "square", 0.05);
  }

  explosion() {
    if (!this.ready("exp", 45)) return;
    this.noise(0.3, 0.4, 2400, 250);
  }

  bigExplosion() {
    if (!this.ready("bigexp", 200)) return;
    this.noise(1.1, 0.7, 1500, 60);
    this.tone(140, 35, 0.9, "sine", 0.5);
  }

  playerDown() {
    if (!this.ready("down", 300)) return;
    this.noise(1.0, 0.6, 3000, 80);
    this.tone(520, 50, 0.9, "sawtooth", 0.22);
  }

  powerUp() {
    if (!this.ready("pow", 100)) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.01, 0.09, "square", 0.12, i * 0.06));
  }

  extend() {
    if (!this.ready("ext", 300)) return;
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.14, "triangle", 0.2, i * 0.11));
  }

  warning() {
    if (!this.ready("warn", 1000)) return;
    for (let i = 0; i < 4; i++) {
      this.tone(440, 430, 0.22, "square", 0.12, i * 0.45);
      this.tone(330, 320, 0.22, "square", 0.12, i * 0.45 + 0.22);
    }
  }

  start() {
    if (!this.ready("start", 300)) return;
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.12, "square", 0.12, i * 0.09));
  }
}
