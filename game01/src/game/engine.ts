// 종스크롤 슈팅 게임 엔진 (Canvas 2D)
// 공중 적은 샷(Z), 지상 적은 폭탄(X)으로 공격하는 2종 무기 시스템

import { Terrain, TILE, TileKind, tileHash } from "./terrain";
import { Sfx } from "./sound";

export const W = 800;
export const H = 600;
const COLS = W / TILE;
const BASE_SCROLL = 52;
const RETICLE_DIST = 150;
const EXTEND_EVERY = 20000;
const BOSS_TIME = 55;
/** 파워 단계별 샷 개수와 확산 각도 */
export const SHOT_COUNTS = [2, 4, 8, 16] as const;
const SHOT_SPREAD = [0, 0.12, 0.32, 0.65];
export const MAX_POWER = SHOT_COUNTS.length - 1;

export type EngineMode = "attract" | "playing" | "paused" | "over";

export interface HudState {
  score: number;
  lives: number;
  area: number;
  power: number;
  bossHp: number | null;
}

export interface EngineCallbacks {
  onHud: (hud: HudState) => void;
  onGameOver: (score: number) => void;
}

interface Player {
  x: number;
  y: number;
  alive: boolean;
  invuln: number;
  respawn: number;
  shotCd: number;
  power: number;
}
interface Shot { x: number; y: number; vx: number; vy: number; dead: boolean }
interface Item { x: number; y: number; baseX: number; t: number; dead: boolean }
interface Bomb { sx: number; sy: number; tx: number; ty: number; t: number; dur: number }
type AirKind = "dart" | "spinner" | "hunter";
interface AirEnemy {
  kind: AirKind;
  x: number; y: number; vx: number; vy: number;
  baseX: number; t: number; hp: number; r: number;
  fired: boolean; score: number; dead: boolean;
}
type GroundKind = "turret" | "tank" | "radar" | "core" | "bossTurret";
interface GroundEnemy {
  kind: GroundKind;
  x: number; y: number; vx: number; hp: number; maxHp: number; r: number;
  fire: number; score: number; dead: boolean; t: number; flash: number;
}
interface Bullet { x: number; y: number; vx: number; vy: number; dead: boolean }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }
interface Crater { x: number; y: number; r: number }
interface FloatText { x: number; y: number; text: string; life: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const KEY_LEFT = ["ArrowLeft", "KeyA"];
const KEY_RIGHT = ["ArrowRight", "KeyD"];
const KEY_UP = ["ArrowUp", "KeyW"];
const KEY_DOWN = ["ArrowDown", "KeyS"];
const KEY_SHOT = ["KeyZ", "KeyJ", "Space"];
const KEY_BOMB = ["KeyX", "KeyK"];

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private cb: EngineCallbacks;
  private keys = new Set<string>();
  private raf = 0;
  private last = 0;
  private time = 0;

  mode: EngineMode = "attract";

  private terrain = new Terrain(COLS);
  private scroll = 0;
  private scrollSpeed = BASE_SCROLL;

  private player!: Player;
  private shots: Shot[] = [];
  private bomb: Bomb | null = null;
  private air: AirEnemy[] = [];
  private ground: GroundEnemy[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private craters: Crater[] = [];
  private texts: FloatText[] = [];
  private items: Item[] = [];
  readonly sfx = new Sfx();

  private score = 0;
  private lives = 3;
  private area = 1;
  private nextExtend = EXTEND_EVERY;
  private areaTime = 0;
  private airTimer = 2;
  private groundDist = 0;
  private boss: GroundEnemy | null = null;
  private bossStopTime = 0;
  private bossEscape = false;
  private overTimer = 0;
  private lastHud = "";

  constructor(canvas: HTMLCanvasElement, cb: EngineCallbacks) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context를 사용할 수 없습니다.");
    this.ctx = ctx;
    this.cb = cb;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.resetWorld();
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
  }

  setKey(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  clearKeys() {
    this.keys.clear();
  }

  start() {
    this.sfx.unlock();
    this.sfx.start();
    this.resetWorld();
    this.mode = "playing";
    this.emitHud(true);
  }

  setPaused(paused: boolean) {
    if (paused && this.mode === "playing") this.mode = "paused";
    else if (!paused && this.mode === "paused") this.mode = "playing";
    this.keys.clear();
  }

  private resetWorld() {
    this.player = { x: W / 2, y: H - 90, alive: true, invuln: 2, respawn: 0, shotCd: 0, power: 0 };
    this.items = [];
    this.shots = [];
    this.bomb = null;
    this.air = [];
    this.ground = [];
    this.bullets = [];
    this.particles = [];
    this.craters = [];
    this.texts = [];
    this.score = 0;
    this.lives = 3;
    this.area = 1;
    this.nextExtend = EXTEND_EVERY;
    this.areaTime = 0;
    this.airTimer = 2.5;
    this.groundDist = 0;
    this.boss = null;
    this.bossEscape = false;
    this.bossStopTime = 0;
    this.scrollSpeed = BASE_SCROLL;
    this.overTimer = 0;
  }

  private pressed(codes: string[]) {
    return codes.some((c) => this.keys.has(c));
  }

  private get difficulty() {
    return 1 + (this.area - 1) * 0.28;
  }

  private loop = (now: number) => {
    const dt = this.last ? Math.min((now - this.last) / 1000, 1 / 30) : 0;
    this.last = now;
    if (this.mode !== "paused") {
      this.time += dt;
      this.update(dt);
    }
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  // ───────────────────────────── UPDATE ─────────────────────────────

  private update(dt: number) {
    // 스크롤 (보스전에서는 정지)
    let target = BASE_SCROLL;
    if (this.boss && !this.boss.dead && this.boss.y >= 210 && !this.bossEscape) target = 0;
    this.scrollSpeed += (target - this.scrollSpeed) * Math.min(1, dt * 2);
    const dy = this.scrollSpeed * dt;
    this.scroll += dy;
    const kMin = Math.floor(this.scroll / TILE) - 1;
    this.terrain.ensure(Math.floor((H + this.scroll) / TILE) + 2);
    this.terrain.prune(kMin);

    for (const c of this.craters) c.y += dy;
    this.craters = this.craters.filter((c) => c.y < H + 40);

    if (this.mode === "attract") return;

    if (this.mode === "playing") {
      this.areaTime += dt;
      this.updatePlayer(dt);
      this.spawn(dt, dy);
    }

    this.updateShots(dt);
    this.updateBomb(dt, dy);
    this.updateAir(dt);
    this.updateGround(dt, dy);
    this.updateBullets(dt);
    this.updateParticles(dt);
    this.updateItems(dt);
    this.updateBoss(dt);

    if (this.mode === "over") {
      this.overTimer += dt;
    }
    this.emitHud();
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    if (!p.alive) {
      p.respawn -= dt;
      if (p.respawn <= 0) {
        if (this.lives <= 0) {
          this.mode = "over";
          this.cb.onGameOver(this.score);
          return;
        }
        p.alive = true;
        p.x = W / 2;
        p.y = H - 90;
        p.invuln = 2.5;
        this.bullets = [];
      }
      return;
    }

    let mx = 0;
    let my = 0;
    if (this.pressed(KEY_LEFT)) mx -= 1;
    if (this.pressed(KEY_RIGHT)) mx += 1;
    if (this.pressed(KEY_UP)) my -= 1;
    if (this.pressed(KEY_DOWN)) my += 1;
    if (mx && my) {
      mx *= Math.SQRT1_2;
      my *= Math.SQRT1_2;
    }
    const speed = 230;
    p.x = Math.max(20, Math.min(W - 20, p.x + mx * speed * dt));
    p.y = Math.max(RETICLE_DIST + 20, Math.min(H - 30, p.y + my * speed * dt));
    p.invuln = Math.max(0, p.invuln - dt);

    p.shotCd -= dt;
    if (this.pressed(KEY_SHOT) && p.shotCd <= 0) {
      p.shotCd = 0.1;
      this.fireShots(p);
    }
    if (this.pressed(KEY_BOMB) && !this.bomb) {
      this.bomb = { sx: p.x, sy: p.y - 8, tx: p.x, ty: p.y - RETICLE_DIST, t: 0, dur: 0.5 };
      this.sfx.bombDrop();
    }
  }

  /** 파워 단계에 따라 2 → 4 → 8 → 16발을 부채꼴로 발사 */
  private fireShots(p: Player) {
    const n = SHOT_COUNTS[p.power];
    const spread = SHOT_SPREAD[p.power];
    const speed = 640;
    const half = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const t = (i - half) / half; // -1 .. 1
      const a = t * spread;
      this.shots.push({
        x: p.x + t * (n === 2 ? 7 : 10),
        y: p.y - 14 + Math.abs(t) * 6,
        vx: Math.sin(a) * speed,
        vy: -Math.cos(a) * speed,
        dead: false,
      });
    }
    this.sfx.shot(p.power);
  }

  private spawn(dt: number, dy: number) {
    const d = this.difficulty;
    const bossOn = !!this.boss;

    // 공중 적 편대
    this.airTimer -= dt;
    if (this.airTimer <= 0) {
      this.airTimer = rand(1.4, 2.6) / d * (bossOn ? 2.2 : 1);
      const pattern = pick<AirKind>(this.area === 1 && this.areaTime < 15 ? ["dart"] : ["dart", "dart", "spinner", "hunter"]);
      if (pattern === "dart") {
        const baseX = rand(60, W - 60);
        const n = 4 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) {
          this.air.push(this.makeAir("dart", baseX, -20 - i * 42, i * 0.35));
        }
      } else if (pattern === "spinner") {
        const n = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) {
          this.air.push(this.makeAir("spinner", rand(50, W - 50), -30 - i * 50, 0));
        }
      } else {
        for (let i = 0; i < 2; i++) {
          const fromLeft = Math.random() < 0.5;
          const e = this.makeAir("hunter", fromLeft ? -20 : W + 20, rand(40, 200), 0);
          const p = this.player;
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          const sp = 230 + 30 * d;
          e.vx = Math.cos(ang) * sp;
          e.vy = Math.sin(ang) * sp;
          this.air.push(e);
        }
      }
    }

    // 지상 적 (스크롤 거리 기준)
    if (!bossOn) {
      this.groundDist += dy;
      const every = 70 / d;
      while (this.groundDist >= every) {
        this.groundDist -= every;
        if (Math.random() < 0.75) this.spawnGround();
      }
    }

    // 보스 요새
    if (!bossOn && this.areaTime >= BOSS_TIME) {
      this.spawnBoss();
    }
  }

  private makeAir(kind: AirKind, x: number, y: number, phase: number): AirEnemy {
    const d = this.difficulty;
    const base = { x, y, vx: 0, vy: 0, baseX: x, t: phase, fired: false, dead: false };
    if (kind === "dart") return { ...base, kind, vy: 150 + 20 * d, hp: 1, r: 12, score: 50 };
    if (kind === "spinner") return { ...base, kind, vy: 230, hp: 2, r: 14, score: 120 };
    return { ...base, kind, hp: 1, r: 12, score: 100 };
  }

  private groundY = -24;

  private tileAtScreen(x: number, y: number) {
    const k = Math.floor((H + this.scroll - y) / TILE);
    const c = Math.floor(x / TILE);
    return this.terrain.get(k, c);
  }

  private spawnGround() {
    for (let tries = 0; tries < 6; tries++) {
      const c = Math.floor(Math.random() * COLS);
      const x = c * TILE + TILE / 2;
      const tile = this.tileAtScreen(x, this.groundY);
      if (tile === TileKind.Water) continue;
      const d = this.difficulty;
      let kind: GroundKind;
      const r = Math.random();
      if (tile === TileKind.Pad) kind = r < 0.5 ? "turret" : "radar";
      else if (tile === TileKind.Road) kind = "tank";
      else kind = r < 0.5 ? "turret" : r < 0.8 ? "tank" : "radar";
      const hp = 1;
      const score = kind === "turret" ? 200 : kind === "tank" ? 300 : 500;
      this.ground.push({
        kind, x, y: this.groundY, vx: kind === "tank" ? rand(-30, 30) : 0,
        hp, maxHp: hp, r: kind === "radar" ? 14 : 13,
        fire: rand(1, 2.5) / d, score, dead: false, t: Math.random() * 10, flash: 0,
      });
      return;
    }
  }

  private spawnBoss() {
    const cx = W / 2;
    const cy = -110;
    const core: GroundEnemy = {
      kind: "core", x: cx, y: cy, vx: 0, hp: 8 + this.area * 2, maxHp: 8 + this.area * 2,
      r: 26, fire: 3, score: 5000 * this.area, dead: false, t: 0, flash: 0,
    };
    this.boss = core;
    this.bossEscape = false;
    this.bossStopTime = 0;
    this.ground.push(core);
    const offs = [[-130, -40], [130, -40], [-130, 60], [130, 60], [0, -95]];
    for (const [ox, oy] of offs) {
      this.ground.push({
        kind: "bossTurret", x: cx + ox, y: cy + oy, vx: 0, hp: 2, maxHp: 2, r: 15,
        fire: rand(1, 2), score: 800, dead: false, t: 0, flash: 0,
      });
    }
    this.addText(W / 2, H / 2 - 40, "WARNING: 요새 접근");
    this.sfx.warning();
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    if (!b.dead && this.scrollSpeed < 1 && !this.bossEscape) {
      this.bossStopTime += dt;
      if (this.bossStopTime > 30) this.bossEscape = true;
    }
    if (b.dead || b.y > H + 120) {
      const destroyed = b.dead;
      b.dead = true;
      for (const o of this.ground) if (o.kind === "bossTurret") o.dead = true;
      this.boss = null;
      this.area += 1;
      this.areaTime = 0;
      this.addText(W / 2, H / 2, destroyed ? `AREA ${this.area}` : `요새 통과… AREA ${this.area}`);
    }
  }

  private updateShots(dt: number) {
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y < -20 || s.x < -20 || s.x > W + 20) s.dead = true;
      for (const e of this.air) {
        if (e.dead || s.dead) continue;
        if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + 4) ** 2) {
          s.dead = true;
          e.hp -= 1;
          if (e.hp <= 0) {
            e.dead = true;
            this.addScore(e.score, e.x, e.y);
            this.explode(e.x, e.y, 16, ["#fff3b0", "#ffb347", "#ff6b3d"]);
            this.sfx.explosion();
            this.maybeDropItem(e.x, e.y, e.kind === "spinner" ? 0.3 : 0.05);
          } else {
            this.sparks(e.x, e.y);
            this.sfx.hit();
          }
        }
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  private updateBomb(dt: number, dy: number) {
    const b = this.bomb;
    if (!b) return;
    b.t += dt;
    b.ty += dy;
    if (b.t >= b.dur) {
      this.bomb = null;
      this.explode(b.tx, b.ty, 12, ["#ffffff", "#ffd36b", "#ff8a3d"], 0.6);
      let hit = false;
      for (const g of this.ground) {
        if (g.dead) continue;
        if ((g.x - b.tx) ** 2 + (g.y - b.ty) ** 2 < (g.r + 16) ** 2) {
          hit = true;
          g.hp -= 1;
          g.flash = 0.15;
          if (g.hp <= 0) this.destroyGround(g);
          else this.sfx.hit();
        }
      }
      if (!hit) {
        this.craters.push({ x: b.tx, y: b.ty, r: 7 });
        this.sfx.explosion();
      }
    }
  }

  private destroyGround(g: GroundEnemy) {
    g.dead = true;
    this.addScore(g.score, g.x, g.y);
    this.craters.push({ x: g.x, y: g.y, r: g.kind === "core" ? 34 : 15 });
    this.explode(g.x, g.y, g.kind === "core" ? 70 : 22, ["#fff3b0", "#ff9f43", "#d64545", "#555"]);
    if (g.kind === "core") this.sfx.bigExplosion();
    else this.sfx.explosion();
    if (g.kind === "radar") this.maybeDropItem(g.x, g.y, 0.6);
    else if (g.kind === "bossTurret") this.maybeDropItem(g.x, g.y, 0.4);
    else this.maybeDropItem(g.x, g.y, 0.06);
    if (g.kind === "core") {
      this.dropItem(g.x, g.y);
      for (const o of this.ground) {
        if (!o.dead && o.kind === "bossTurret") {
          o.dead = true;
          this.craters.push({ x: o.x, y: o.y, r: 15 });
          this.explode(o.x, o.y, 22, ["#fff3b0", "#ff9f43", "#d64545"]);
        }
      }
      this.bullets = [];
    }
  }

  private updateAir(dt: number) {
    const p = this.player;
    const d = this.difficulty;
    for (const e of this.air) {
      e.t += dt;
      if (e.kind === "dart") {
        e.y += e.vy * dt;
        e.x = e.baseX + Math.sin(e.t * 2.6) * 55;
        if (!e.fired && e.y > 120 && e.y < 300 && Math.random() < 0.006 * d) {
          e.fired = true;
          this.aimShot(e.x, e.y, 190 + 20 * d);
        }
      } else if (e.kind === "spinner") {
        if (e.t < 1.1) {
          e.y += e.vy * dt;
          e.vy = Math.max(10, e.vy - 200 * dt);
        } else if (!e.fired) {
          e.fired = true;
          this.aimShot(e.x, e.y, 200 + 25 * d);
          if (d > 1.4) {
            this.aimShot(e.x, e.y, 200 + 25 * d, 0.25);
            this.aimShot(e.x, e.y, 200 + 25 * d, -0.25);
          }
          e.vx = (e.x < W / 2 ? 1 : -1) * 120;
          e.vy = -40;
        } else {
          e.vx *= 1 + dt;
          e.vy -= 260 * dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      if (e.y > H + 40 || e.y < -200 || e.x < -60 || e.x > W + 60) e.dead = true;

      if (!e.dead && p.alive && p.invuln <= 0 && this.mode === "playing") {
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + 9) ** 2) {
          e.dead = true;
          this.explode(e.x, e.y, 14, ["#ffb347", "#ff6b3d"]);
          this.killPlayer();
        }
      }
    }
    this.air = this.air.filter((e) => !e.dead);
  }

  private updateGround(dt: number, dy: number) {
    const d = this.difficulty;
    for (const g of this.ground) {
      g.y += dy;
      g.t += dt;
      g.flash = Math.max(0, g.flash - dt);
      if (g.kind === "tank") {
        g.x += g.vx * dt;
        if (g.x < 16 || g.x > W - 16) g.vx = -g.vx;
      }
      if (g.dead) continue;
      if (g.y > H + 40 && g.kind !== "core") g.dead = true;
      if (g.y < 10 || g.y > H - 120 || this.mode !== "playing" || !this.player.alive) continue;

      g.fire -= dt;
      if (g.fire > 0) continue;
      if (g.kind === "turret") {
        g.fire = rand(1.8, 3) / d;
        this.aimShot(g.x, g.y, 170 + 20 * d);
      } else if (g.kind === "tank") {
        g.fire = rand(2.2, 3.4) / d;
        this.aimShot(g.x, g.y, 160 + 20 * d);
      } else if (g.kind === "bossTurret") {
        g.fire = rand(1.2, 2) / d;
        for (const off of [-0.22, 0, 0.22]) this.aimShot(g.x, g.y, 180 + 20 * d, off);
      } else if (g.kind === "core") {
        g.fire = 2.6 / d;
        const n = 10;
        const rot = g.t;
        for (let i = 0; i < n; i++) {
          const a = rot + (i / n) * Math.PI * 2;
          this.bullets.push({ x: g.x, y: g.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, dead: false });
        }
      } else {
        g.fire = 999;
      }
    }
    this.ground = this.ground.filter((g) => !g.dead);
  }

  private updateBullets(dt: number) {
    const p = this.player;
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) b.dead = true;
      if (!b.dead && p.alive && p.invuln <= 0 && this.mode === "playing") {
        if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 7 ** 2) {
          b.dead = true;
          this.killPlayer();
        }
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
  }

  private updateParticles(dt: number) {
    for (const q of this.particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 1 - dt * 2;
      q.vy *= 1 - dt * 2;
      q.life -= dt;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const t of this.texts) {
      t.y -= 30 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  private maybeDropItem(x: number, y: number, chance: number) {
    if (this.mode === "playing" && Math.random() < chance) this.dropItem(x, y);
  }

  private dropItem(x: number, y: number) {
    this.items.push({ x, y, baseX: x, t: 0, dead: false });
  }

  private updateItems(dt: number) {
    const p = this.player;
    for (const it of this.items) {
      it.t += dt;
      it.y += 65 * dt;
      it.x = it.baseX + Math.sin(it.t * 2.2) * 18;
      if (it.y > H + 20) it.dead = true;
      if (!it.dead && p.alive && this.mode === "playing" && (it.x - p.x) ** 2 + (it.y - p.y) ** 2 < 24 ** 2) {
        it.dead = true;
        if (p.power < MAX_POWER) {
          p.power += 1;
          this.addText(p.x, p.y - 30, `POWER UP! ×${SHOT_COUNTS[p.power]}`);
        } else {
          this.score += 1000;
          this.addText(p.x, p.y - 30, "MAX 1000");
        }
        this.sfx.powerUp();
        this.explode(it.x, it.y, 10, ["#7cf9ff", "#ffffff", "#5ab0ff"], 0.5);
      }
    }
    this.items = this.items.filter((i) => !i.dead);
  }

  private aimShot(x: number, y: number, speed: number, offset = 0) {
    const p = this.player;
    const a = Math.atan2(p.y - y, p.x - x) + offset;
    this.bullets.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dead: false });
  }

  private killPlayer() {
    const p = this.player;
    if (!p.alive) return;
    p.alive = false;
    p.respawn = 1.6;
    // 격추되면 파워 한 단계 하락
    p.power = Math.max(0, p.power - 1);
    this.sfx.playerDown();
    this.lives -= 1;
    this.bomb = null;
    this.explode(p.x, p.y, 50, ["#ffffff", "#9fd8ff", "#ffb347", "#ff5e3a"]);
  }

  private addScore(n: number, x: number, y: number) {
    if (this.mode !== "playing") return;
    this.score += n;
    if (n >= 200) this.addText(x, y - 10, String(n));
    if (this.score >= this.nextExtend) {
      this.nextExtend += EXTEND_EVERY;
      this.lives += 1;
      this.addText(this.player.x, this.player.y - 30, "1UP!");
      this.sfx.extend();
    }
  }

  private addText(x: number, y: number, text: string) {
    this.texts.push({ x, y, text, life: 1.4 });
  }

  private explode(x: number, y: number, n: number, colors: string[], scale = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(30, 190) * scale;
      const life = rand(0.3, 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color: pick(colors), size: rand(2, 5) });
    }
  }

  private sparks(x: number, y: number) {
    this.explode(x, y, 4, ["#ffffff", "#ffe08a"], 0.6);
  }

  private emitHud(force = false) {
    const hud: HudState = {
      score: this.score,
      lives: Math.max(0, this.lives),
      area: this.area,
      power: this.player.power,
      bossHp: this.boss && !this.boss.dead ? this.boss.hp / this.boss.maxHp : null,
    };
    const key = `${hud.score}|${hud.lives}|${hud.area}|${hud.power}|${hud.bossHp}`;
    if (force || key !== this.lastHud) {
      this.lastHud = key;
      this.cb.onHud(hud);
    }
  }

  // ───────────────────────────── RENDER ─────────────────────────────

  private render() {
    const ctx = this.ctx;
    this.drawTerrain();

    for (const c of this.craters) {
      ctx.fillStyle = "rgba(30,22,15,0.55)";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.r, c.r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(10,8,5,0.5)";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.r * 0.55, c.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const g of this.ground) this.drawGround(g);

    // 그림자 (공중 유닛)
    for (const e of this.air) this.drawAir(e, true);
    if (this.mode !== "attract" && this.player.alive) this.drawFighter(this.player.x + 18, this.player.y + 26, 0.65, true);

    if (this.bomb) {
      const b = this.bomb;
      const k = b.t / b.dur;
      const x = b.sx + (b.tx - b.sx) * k;
      const y = b.sy + (b.ty - b.sy) * k;
      const r = 5 * (1 - k * 0.55);
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffcf5c";
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of this.air) this.drawAir(e, false);

    // 샷
    ctx.strokeStyle = "#e9fbff";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.shadowColor = "#6fd3ff";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (const s of this.shots) {
      const k = 14 / 640;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * k, s.y - s.vy * k);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    for (const it of this.items) this.drawItem(it);

    if (this.mode !== "attract") {
      const p = this.player;
      if (p.alive) {
        this.drawReticle(p.x, p.y - RETICLE_DIST);
        const blink = p.invuln > 0 && Math.floor(this.time * 16) % 2 === 0;
        if (!blink) this.drawFighter(p.x, p.y, 1, false);
      }
    }

    // 적 탄
    for (const b of this.bullets) {
      ctx.fillStyle = "#ff7a2f";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff1c1";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const q of this.particles) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = "bold 14px ui-monospace, monospace";
    ctx.textAlign = "center";
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.fillStyle = "#000";
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = "#ffe66d";
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    // 비네트
    const grd = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    grd.addColorStop(0, "rgba(0,0,0,0)");
    grd.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
  }

  private drawTerrain() {
    const ctx = this.ctx;
    const kMin = Math.floor(this.scroll / TILE);
    const kMax = Math.floor((H + this.scroll) / TILE) + 1;
    const seed = this.terrain.seed;
    for (let k = kMin; k <= kMax; k++) {
      const y = H - (k + 1) * TILE + this.scroll;
      for (let c = 0; c < COLS; c++) {
        const x = c * TILE;
        const t = this.terrain.get(k, c);
        const h = tileHash(c, k, seed);
        switch (t) {
          case TileKind.Grass:
            ctx.fillStyle = h < 0.5 ? "#5b8f3e" : "#5f9441";
            ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
            ctx.fillStyle = "#6fa64d";
            ctx.fillRect(x + h * 24, y + ((h * 7) % 1) * 24, 3, 3);
            break;
          case TileKind.Forest:
            ctx.fillStyle = "#3f6e2c";
            ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
            for (let i = 0; i < 3; i++) {
              const hx = x + 6 + ((h * (i + 3) * 13.7) % 1) * 20;
              const hy = y + 6 + ((h * (i + 5) * 7.3) % 1) * 20;
              ctx.fillStyle = "#2d5420";
              ctx.beginPath();
              ctx.arc(hx + 2, hy + 2, 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = i === 1 ? "#4f8a37" : "#467d31";
              ctx.beginPath();
              ctx.arc(hx, hy, 7, 0, Math.PI * 2);
              ctx.fill();
            }
            break;
          case TileKind.Water: {
            ctx.fillStyle = "#2f6fa8";
            ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
            ctx.strokeStyle = "rgba(170,220,255,0.35)";
            ctx.lineWidth = 1.5;
            const off = (this.time * 18 + h * 30) % TILE;
            ctx.beginPath();
            ctx.moveTo(x + 4, y + off);
            ctx.quadraticCurveTo(x + 10, y + off - 3, x + 16, y + off);
            ctx.stroke();
            break;
          }
          case TileKind.Sand:
            ctx.fillStyle = h < 0.5 ? "#c9b27a" : "#c4ac73";
            ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
            break;
          case TileKind.Road:
            ctx.fillStyle = "#6f6a62";
            ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
            ctx.fillStyle = "#d9d2b8";
            if (k % 2 === 0) ctx.fillRect(x + TILE / 2 - 1.5, y + 6, 3, 16);
            break;
          case TileKind.Pad:
            ctx.fillStyle = "#8d9096";
            ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
            ctx.strokeStyle = "#757880";
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
            break;
        }
      }
    }
  }

  private drawItem(it: Item) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(it.x, it.y);
    const pulse = 0.5 + 0.5 * Math.sin(it.t * 8);
    ctx.shadowColor = "#5ee7ff";
    ctx.shadowBlur = 10 + pulse * 10;
    ctx.fillStyle = pulse > 0.5 ? "#1e90ff" : "#ff4d6d";
    ctx.beginPath();
    ctx.roundRect(-13, -10, 26, 20, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("P", 0, 1);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  }

  private drawReticle(x: number, y: number) {
    const ctx = this.ctx;
    const locked = this.ground.some((g) => !g.dead && (g.x - x) ** 2 + (g.y - y) ** 2 < (g.r + 14) ** 2);
    const blink = locked && Math.floor(this.time * 10) % 2 === 0;
    ctx.strokeStyle = locked ? (blink ? "#ff3b3b" : "#ffd23b") : "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    const s = 11;
    ctx.beginPath();
    ctx.moveTo(x - s, y - s + 5); ctx.lineTo(x - s, y - s); ctx.lineTo(x - s + 5, y - s);
    ctx.moveTo(x + s - 5, y - s); ctx.lineTo(x + s, y - s); ctx.lineTo(x + s, y - s + 5);
    ctx.moveTo(x + s, y + s - 5); ctx.lineTo(x + s, y + s); ctx.lineTo(x + s - 5, y + s);
    ctx.moveTo(x - s + 5, y + s); ctx.lineTo(x - s, y + s); ctx.lineTo(x - s, y + s - 5);
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }

  private drawFighter(x: number, y: number, scale: number, shadow: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (!shadow) {
      const flick = 7 + Math.sin(this.time * 60) * 2;
      ctx.fillStyle = "rgba(120,210,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(-4, 16, 2.5, flick, 0, 0, Math.PI * 2);
      ctx.ellipse(4, 16, 2.5, flick, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(5, -6);
    ctx.lineTo(19, 6);
    ctx.lineTo(19, 11);
    ctx.lineTo(7, 9);
    ctx.lineTo(7, 15);
    ctx.lineTo(-7, 15);
    ctx.lineTo(-7, 9);
    ctx.lineTo(-19, 11);
    ctx.lineTo(-19, 6);
    ctx.lineTo(-5, -6);
    ctx.closePath();
    if (shadow) {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fill();
      ctx.restore();
      return;
    }
    const body = ctx.createLinearGradient(-19, 0, 19, 0);
    body.addColorStop(0, "#9aa8bb");
    body.addColorStop(0.5, "#f1f5fa");
    body.addColorStop(1, "#9aa8bb");
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = "#3d4a5c";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#e0413c";
    ctx.fillRect(-17, 7, 5, 3);
    ctx.fillRect(12, 7, 5, 3);
    ctx.fillStyle = "#2a8cff";
    ctx.beginPath();
    ctx.ellipse(0, -5, 3, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillRect(-1, -9, 1.5, 4);
    ctx.restore();
  }

  private drawAir(e: AirEnemy, shadow: boolean) {
    const ctx = this.ctx;
    ctx.save();
    if (shadow) {
      ctx.translate(e.x + 16, e.y + 24);
      ctx.scale(0.6, 0.6);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.translate(e.x, e.y);
    if (e.kind === "dart") {
      ctx.fillStyle = "#c7ccd4";
      ctx.strokeStyle = "#454b57";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(12, -8);
      ctx.lineTo(0, -3);
      ctx.lineTo(-12, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7e3bd1";
      ctx.beginPath();
      ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === "spinner") {
      ctx.rotate(e.t * 8);
      ctx.strokeStyle = "#e2e6ec";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#3a3f4a";
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(9, -3, 7, 6);
      }
      ctx.fillStyle = e.hp > 1 ? "#24c0a5" : "#ff5d5d";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(Math.atan2(e.vy, e.vx) - Math.PI / 2);
      ctx.fillStyle = "#3b3f48";
      ctx.strokeStyle = "#ff9b3d";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 15);
      ctx.lineTo(10, -10);
      ctx.lineTo(0, -5);
      ctx.lineTo(-10, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGround(g: GroundEnemy) {
    const ctx = this.ctx;
    const p = this.player;
    const aim = Math.atan2(p.y - g.y, p.x - g.x);
    ctx.save();
    ctx.translate(g.x, g.y);
    const hitFlash = g.flash > 0;

    if (g.kind === "turret" || g.kind === "bossTurret") {
      const big = g.kind === "bossTurret";
      const r = big ? 15 : 12;
      ctx.fillStyle = hitFlash ? "#fff" : big ? "#4b4f5c" : "#5c616b";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#2a2d33";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.rotate(aim);
      ctx.fillStyle = "#2a2d33";
      ctx.fillRect(0, -2.5, r + 6, 5);
      ctx.fillStyle = big ? "#e04848" : "#d8a33a";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === "tank") {
      ctx.rotate(g.vx > 0 ? -Math.PI / 2 : Math.PI / 2);
      ctx.fillStyle = "#2f3328";
      ctx.fillRect(-12, -11, 24, 5);
      ctx.fillRect(-12, 6, 24, 5);
      ctx.fillStyle = hitFlash ? "#fff" : "#6b7a45";
      ctx.fillRect(-10, -7, 20, 14);
      ctx.rotate(aim - (g.vx > 0 ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillStyle = "#4e5a32";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0, -1.8, 14, 3.6);
    } else if (g.kind === "radar") {
      ctx.fillStyle = hitFlash ? "#fff" : "#7b8089";
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeStyle = "#3d4048";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.rotate(g.t * 2);
      ctx.strokeStyle = "#e9edf2";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 8, -0.9, 0.9);
      ctx.stroke();
      ctx.fillStyle = "#3ad17a";
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === "core") {
      // 요새 본체
      ctx.fillStyle = "#3d414b";
      ctx.strokeStyle = "#22252b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-150, -70);
      ctx.lineTo(-60, -125);
      ctx.lineTo(60, -125);
      ctx.lineTo(150, -70);
      ctx.lineTo(150, 85);
      ctx.lineTo(90, 115);
      ctx.lineTo(-90, 115);
      ctx.lineTo(-150, 85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#565b67";
      ctx.lineWidth = 1;
      for (let i = -120; i <= 120; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, -100);
        ctx.lineTo(i, 100);
        ctx.stroke();
      }
      ctx.fillStyle = "#2b2e35";
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      }
      ctx.closePath();
      ctx.fill();
      const pulse = 0.6 + 0.4 * Math.sin(this.time * 6);
      ctx.fillStyle = hitFlash ? "#ffffff" : `rgba(255,${Math.floor(60 + 80 * pulse)},60,1)`;
      ctx.shadowColor = "#ff4a2f";
      ctx.shadowBlur = 18 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
}
