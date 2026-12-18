"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";

export type AuthState = { error?: string; username?: string } | undefined;

const USERNAME_RE = /^[a-zA-Z0-9_]{4,20}$/;

function safeNext(next: FormDataEntryValue | null) {
  const value = typeof next === "string" ? next : "";
  // 오픈 리다이렉트 방지: 내부 경로만 허용
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!USERNAME_RE.test(username)) {
    return { error: "아이디는 영문/숫자/_ 4~20자로 입력해 주세요.", username };
  }
  if (password.length < 4) {
    return { error: "비밀번호는 4자 이상 입력해 주세요.", username };
  }
  if (password !== confirm) {
    return { error: "비밀번호 확인이 일치하지 않습니다.", username };
  }

  const sql = await db();
  // UNIQUE 제약과 함께 ON CONFLICT로 중복 아이디를 원자적으로 처리
  const rows = await sql`
    INSERT INTO users (username, password_hash)
    VALUES (${username}, ${hashPassword(password)})
    ON CONFLICT (username) DO NOTHING
    RETURNING id`;
  const created = rows[0] as { id: number } | undefined;
  if (!created) return { error: "이미 사용 중인 아이디입니다.", username };

  await createSession(created.id);
  redirect("/");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "아이디와 비밀번호를 입력해 주세요.", username };
  }

  const sql = await db();
  const rows = await sql`SELECT id, password_hash FROM users WHERE username = ${username}`;
  const user = rows[0] as { id: number; password_hash: string } | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    return { error: "아이디 또는 비밀번호가 올바르지 않습니다.", username };
  }

  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
