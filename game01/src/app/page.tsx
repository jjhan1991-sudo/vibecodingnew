import { ShooterGame } from "@/components/game/shooter-game";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 px-4 py-6">
      <ShooterGame />
    </main>
  );
}
