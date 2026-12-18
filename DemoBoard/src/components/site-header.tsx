import { Suspense } from "react";
import Link from "next/link";
import { LogOut, MessageSquareText, UserRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { Button, buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <MessageSquareText className="size-5" />
          DemoBoard
        </Link>
        {/* 세션을 읽는 부분만 요청 시점에 스트리밍 */}
        <Suspense fallback={<div className="h-7 w-32" />}>
          <UserNav />
        </Suspense>
      </div>
    </header>
  );
}

async function UserNav() {
  const user = await getCurrentUser();

  return (
    <nav className="flex items-center gap-2">
      {user ? (
        <>
          <span className="hidden items-center gap-1 text-sm text-muted-foreground sm:flex">
            <UserRound className="size-4" />
            <strong className="font-medium text-foreground">{user.username}</strong>님
          </span>
          <form action={logout}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut />
              로그아웃
            </Button>
          </form>
        </>
      ) : (
        <>
          <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            로그인
          </Link>
          <Link href="/signup" className={buttonVariants({ size: "sm" })}>
            회원가입
          </Link>
        </>
      )}
    </nav>
  );
}
