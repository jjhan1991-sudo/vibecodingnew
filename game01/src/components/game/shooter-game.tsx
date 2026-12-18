"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Plane, Crosshair, Trophy, Volume2, VolumeX, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GameEngine, H, MAX_POWER, SHOT_COUNTS, W, type HudState } from "@/game/engine";

type Status = "title" | "playing" | "paused" | "gameover";

const HI_KEY = "game01.hiScore";
const MUTE_KEY = "game01.muted";
const BLOCKED_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground shadow-[0_1px_0_var(--border)]">
      {children}
    </kbd>
  );
}

export function ShooterGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const statusRef = useRef<Status>("title");
  const [status, setStatusState] = useState<Status>("title");
  const [hud, setHud] = useState<HudState>({ score: 0, lives: 3, area: 1, power: 0, bossHp: null });
  const [hiScore, setHiScore] = useState(0);
  const [lastScore, setLastScore] = useState(0);
  const [newRecord, setNewRecord] = useState(false);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);

  const setStatus = useCallback((s: Status) => {
    statusRef.current = s;
    setStatusState(s);
  }, []);

  useEffect(() => {
    const saved = Number(localStorage.getItem(HI_KEY) ?? 0);
    // localStorage는 클라이언트에서만 읽을 수 있으므로 마운트 후 동기화
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved > 0) setHiScore(saved);
    const m = localStorage.getItem(MUTE_KEY) === "1";
    mutedRef.current = m;
    setMuted(m);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, {
      onHud: setHud,
      onGameOver: (score) => {
        setLastScore(score);
        const prev = Number(localStorage.getItem(HI_KEY) ?? 0);
        const record = score > prev;
        setNewRecord(record);
        if (record) {
          localStorage.setItem(HI_KEY, String(score));
          setHiScore(score);
        }
        setStatus("gameover");
      },
    });
    engine.sfx.setMuted(mutedRef.current);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [setStatus]);

  const toggleMute = useCallback(() => {
    const m = !mutedRef.current;
    mutedRef.current = m;
    setMuted(m);
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
    engineRef.current?.sfx.unlock();
    engineRef.current?.sfx.setMuted(m);
  }, []);

  const startGame = useCallback(() => {
    engineRef.current?.start();
    setNewRecord(false);
    setStatus("playing");
  }, [setStatus]);

  const togglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (statusRef.current === "playing") {
      engine.setPaused(true);
      setStatus("paused");
    } else if (statusRef.current === "paused") {
      engine.setPaused(false);
      setStatus("playing");
    }
  }, [setStatus]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (BLOCKED_KEYS.has(e.code)) e.preventDefault();
      const s = statusRef.current;
      if (e.code === "KeyP" || e.code === "Escape") {
        togglePause();
        return;
      }
      if (e.code === "KeyM") {
        toggleMute();
        return;
      }
      if (e.code === "Enter" && (s === "title" || s === "gameover")) {
        startGame();
        return;
      }
      engineRef.current?.setKey(e.code, true);
    };
    const up = (e: KeyboardEvent) => engineRef.current?.setKey(e.code, false);
    const blur = () => {
      engineRef.current?.clearKeys();
      if (statusRef.current === "playing") togglePause();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [startGame, togglePause, toggleMute]);

  const displayHi = Math.max(hiScore, hud.score);

  return (
    <div className="flex w-full flex-col items-center gap-6 xl:flex-row xl:items-start xl:justify-center">
      <div className="flex flex-col gap-2">
        {/* HUD */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm">
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] tracking-widest text-muted-foreground">SCORE</span>
            <span className="tabular-nums text-lg font-semibold">{hud.score.toLocaleString()}</span>
          </div>
          <div className="flex flex-col items-center leading-tight">
            <span className="text-[10px] tracking-widest text-muted-foreground">HI-SCORE</span>
            <span className="tabular-nums text-lg font-semibold text-amber-400">{displayHi.toLocaleString()}</span>
          </div>
          <div className="flex flex-col items-center gap-1 leading-tight">
            <span className="text-[10px] tracking-widest text-muted-foreground">POWER</span>
            <div className="flex items-center gap-1.5">
              <div className="flex gap-0.5">
                {SHOT_COUNTS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-3 w-5 rounded-sm ${i <= hud.power ? (hud.power === MAX_POWER ? "bg-amber-400" : "bg-sky-400") : "bg-muted"}`}
                  />
                ))}
              </div>
              <span className="flex items-center gap-0.5 tabular-nums text-sm font-semibold">
                <Zap className="size-3.5 text-amber-400" />×{SHOT_COUNTS[hud.power]}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge variant="secondary" className="font-mono">AREA {hud.area}</Badge>
            <div className="flex gap-0.5" aria-label={`남은 기체 ${hud.lives}`}>
              {Array.from({ length: Math.min(hud.lives, 6) }).map((_, i) => (
                <Plane key={i} className="size-3.5 -rotate-45 text-sky-400" />
              ))}
            </div>
          </div>
        </div>

        {/* 캔버스 */}
        <div
          className="relative overflow-hidden rounded-lg border border-border bg-black shadow-2xl"
          style={{ width: `min(${W}px, 94vw, calc((100dvh - 10rem) * ${W / H}))`, aspectRatio: `${W} / ${H}` }}
        >
          <canvas ref={canvasRef} className="block size-full" style={{ imageRendering: "auto" }} />

          {hud.bossHp !== null && status === "playing" && (
            <div className="pointer-events-none absolute inset-x-6 top-3">
              <div className="mb-1 text-center font-mono text-[10px] tracking-[0.3em] text-red-300">FORTRESS CORE</div>
              <div className="h-2 overflow-hidden rounded-full bg-black/60 ring-1 ring-red-400/50">
                <div className="h-full bg-red-500 transition-all" style={{ width: `${hud.bossHp * 100}%` }} />
              </div>
            </div>
          )}

          {status !== "playing" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-6 backdrop-blur-[2px]">
              {status === "title" && (
                <Card className="w-full max-w-xs text-center">
                  <CardHeader>
                    <CardTitle className="font-mono text-3xl font-black tracking-widest text-sky-400">SKY LANCER</CardTitle>
                    <CardDescription>공중은 샷으로, 지상은 폭탄으로!</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <Button size="lg" onClick={startGame} className="w-full">
                      <Play /> 게임 시작
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      <Kbd>Enter</Kbd> 키로도 시작할 수 있습니다
                    </p>
                  </CardContent>
                </Card>
              )}
              {status === "paused" && (
                <Card className="w-full max-w-xs text-center">
                  <CardHeader>
                    <CardTitle className="font-mono text-2xl tracking-widest">PAUSED</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <Button onClick={togglePause}>
                      <Play /> 계속하기
                    </Button>
                    <Button variant="outline" onClick={startGame}>
                      <RotateCcw /> 처음부터
                    </Button>
                  </CardContent>
                </Card>
              )}
              {status === "gameover" && (
                <Card className="w-full max-w-xs text-center">
                  <CardHeader>
                    <CardTitle className="font-mono text-2xl tracking-widest text-red-400">GAME OVER</CardTitle>
                    <CardDescription>AREA {hud.area}까지 진출</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <div className="font-mono text-3xl font-bold tabular-nums">{lastScore.toLocaleString()}</div>
                    {newRecord && (
                      <Badge className="mx-auto gap-1">
                        <Trophy className="size-3" /> 최고 기록 갱신!
                      </Badge>
                    )}
                    <Button onClick={startGame}>
                      <RotateCcw /> 다시 하기
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={toggleMute} aria-pressed={muted}>
            {muted ? <VolumeX /> : <Volume2 />}
            {muted ? "소리 켜기" : "소리 끄기"}
          </Button>
          <Button variant="ghost" size="sm" onClick={togglePause} disabled={status !== "playing" && status !== "paused"}>
            {status === "paused" ? <Play /> : <Pause />}
            {status === "paused" ? "계속" : "일시정지"}
          </Button>
        </div>
      </div>

      {/* 조작법 */}
      <div className="flex w-full max-w-sm flex-col gap-4 xl:w-72">
        <Card>
          <CardHeader>
            <CardTitle>조작법</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 text-sm">
            <Row label="이동"><Kbd>←</Kbd><Kbd>↑</Kbd><Kbd>↓</Kbd><Kbd>→</Kbd> / <Kbd>WASD</Kbd></Row>
            <Row label="공중 샷"><Kbd>Z</Kbd> / <Kbd>J</Kbd> / <Kbd>Space</Kbd></Row>
            <Row label="지상 폭탄"><Kbd>X</Kbd> / <Kbd>K</Kbd></Row>
            <Row label="일시정지"><Kbd>P</Kbd> / <Kbd>Esc</Kbd></Row>
            <Row label="소리 켜기/끄기"><Kbd>M</Kbd></Row>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crosshair className="size-4" /> 플레이 팁
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
            <p>기체 앞의 조준경이 <span className="font-medium text-red-400">빨갛게 깜빡이면</span> 지상 목표 위에 있다는 뜻입니다. 이때 폭탄을 떨어뜨리세요.</p>
            <p>폭탄은 한 번에 하나만 떨어집니다. 착탄 타이밍을 노리세요.</p>
            <p>
              깜빡이는 <span className="font-medium text-sky-400">P 아이템</span>을 먹으면 샷이 2 → 4 → 8 → 16발로 늘어납니다. 격추되면 한 단계 내려갑니다. 레이더와 회전기가 아이템을 잘 떨어뜨립니다.
            </p>
            <p>약 1분마다 <span className="font-medium text-foreground">요새</span>가 나타나고 스크롤이 멈춥니다. 중앙 코어를 폭격해 파괴하면 다음 AREA로 넘어갑니다.</p>
            <p>{EXTEND_LABEL}점마다 기체가 1대 늘어납니다.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

const EXTEND_LABEL = "20,000";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">{children}</span>
    </div>
  );
}
