import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

declare global {
  var __demoboardSchema: Promise<void> | undefined;
}

let client: NeonQueryFunction<false, false> | undefined;

function getClient() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL 환경변수가 설정되지 않았습니다 (.env 확인).");
    client = neon(url);
  }
  return client;
}

async function ensureSchema(sql: NeonQueryFunction<false, false>) {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS posts (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      views INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
}

/** Neon SQL 클라이언트. 프로세스당 한 번 테이블을 생성(없을 때만)한 뒤 반환 */
export async function db() {
  const sql = getClient();
  globalThis.__demoboardSchema ??= ensureSchema(sql).catch((err) => {
    globalThis.__demoboardSchema = undefined; // 실패 시 다음 요청에서 재시도
    throw err;
  });
  await globalThis.__demoboardSchema;
  return sql;
}
