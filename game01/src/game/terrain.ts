// 절차적으로 생성되는 종스크롤 지형 (타일 기반)

export const TILE = 32;

export const TileKind = {
  Grass: 0,
  Forest: 1,
  Water: 2,
  Road: 3,
  Pad: 4,
  Sand: 5,
} as const;
export type TileKind = (typeof TileKind)[keyof typeof TileKind];

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

/** 2D value noise, 결과 0..1 */
export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function tileHash(c: number, k: number, seed: number) {
  return hash(c, k, seed + 99);
}

export class Terrain {
  readonly cols: number;
  readonly seed = Math.floor(Math.random() * 100000);
  private rows = new Map<number, Uint8Array>();
  private nextRow = 0;

  private riverOn = true;
  private riverLeft = 40;
  private riverC = 9;
  private riverDrift = 0;
  private riverW = 2;

  private roadOn = false;
  private roadLeft = 30;
  private roadC = 3;

  private padLeft = 0;
  private padCooldown = 20;
  private padStart = 0;
  private padW = 0;

  constructor(cols: number) {
    this.cols = cols;
  }

  ensure(upToRow: number) {
    while (this.nextRow <= upToRow) {
      this.rows.set(this.nextRow, this.generateRow(this.nextRow));
      this.nextRow++;
    }
  }

  prune(belowRow: number) {
    for (const k of this.rows.keys()) {
      if (k < belowRow) this.rows.delete(k);
    }
  }

  get(k: number, c: number): TileKind {
    const row = this.rows.get(k);
    if (!row || c < 0 || c >= this.cols) return TileKind.Grass;
    return row[c] as TileKind;
  }

  private generateRow(k: number): Uint8Array {
    const row = new Uint8Array(this.cols);

    // 강: 구불구불한 띠
    if (--this.riverLeft <= 0) {
      this.riverOn = !this.riverOn;
      this.riverLeft = this.riverOn ? 50 + Math.random() * 60 : 25 + Math.random() * 40;
    }
    this.riverDrift += (Math.random() - 0.5) * 0.25;
    this.riverDrift = Math.max(-0.35, Math.min(0.35, this.riverDrift));
    this.riverC += this.riverDrift;
    if (this.riverC < 2 || this.riverC > this.cols - 3) {
      this.riverDrift = -this.riverDrift;
      this.riverC = Math.max(2, Math.min(this.cols - 3, this.riverC));
    }
    if (Math.random() < 0.05) this.riverW = 1 + Math.floor(Math.random() * 3);

    // 도로
    if (--this.roadLeft <= 0) {
      this.roadOn = !this.roadOn;
      this.roadLeft = 20 + Math.random() * 40;
      if (this.roadOn) this.roadC = 1 + Math.floor(Math.random() * (this.cols - 2));
    }

    // 콘크리트 기지
    if (this.padLeft > 0) {
      this.padLeft--;
    } else if (--this.padCooldown <= 0) {
      this.padLeft = 4 + Math.floor(Math.random() * 4);
      this.padW = 4 + Math.floor(Math.random() * 3);
      this.padStart = Math.floor(Math.random() * (this.cols - this.padW));
      this.padCooldown = 30 + Math.floor(Math.random() * 30);
    }

    for (let c = 0; c < this.cols; c++) {
      let t: TileKind = TileKind.Grass;
      const n = valueNoise(c / 3.2, k / 3.2, this.seed);
      if (n > 0.62) t = TileKind.Forest;

      if (this.roadOn && c === this.roadC) t = TileKind.Road;
      if (this.padLeft > 0 && c >= this.padStart && c < this.padStart + this.padW) t = TileKind.Pad;

      if (this.riverOn) {
        const d = Math.abs(c + 0.5 - this.riverC);
        if (d < this.riverW * 0.5 + 0.5) t = TileKind.Water;
        else if (d < this.riverW * 0.5 + 1.2 && t !== TileKind.Pad) t = TileKind.Sand;
      }
      row[c] = t;
    }
    return row;
  }
}
