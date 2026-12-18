import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";

export type PostSummary = {
  id: number;
  title: string;
  author: string;
  views: number;
  created_at: Date;
};

export type Post = PostSummary & {
  content: string;
  author_id: number;
  updated_at: Date;
};

export const PAGE_SIZE = 10;

export async function listPosts(page: number, query: string) {
  await connection(); // 항상 요청 시점에 DB 조회
  const sql = await db();
  const like = `%${query}%`;
  const offset = (page - 1) * PAGE_SIZE;

  const [countRows, posts] = await Promise.all([
    query
      ? sql`SELECT COUNT(*)::int AS total FROM posts WHERE title ILIKE ${like} OR content ILIKE ${like}`
      : sql`SELECT COUNT(*)::int AS total FROM posts`,
    query
      ? sql`
          SELECT p.id, p.title, u.username AS author, p.views, p.created_at
            FROM posts p JOIN users u ON u.id = p.author_id
           WHERE p.title ILIKE ${like} OR p.content ILIKE ${like}
           ORDER BY p.id DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`
      : sql`
          SELECT p.id, p.title, u.username AS author, p.views, p.created_at
            FROM posts p JOIN users u ON u.id = p.author_id
           ORDER BY p.id DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
  ]);

  const total = (countRows[0] as { total: number }).total;
  return {
    posts: posts as PostSummary[],
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getPost(id: number): Promise<Post | undefined> {
  await connection();
  const sql = await db();
  const rows = await sql`
    SELECT p.*, u.username AS author
      FROM posts p JOIN users u ON u.id = p.author_id
     WHERE p.id = ${id}`;
  return rows[0] as Post | undefined;
}

export async function incrementViews(id: number) {
  const sql = await db();
  await sql`UPDATE posts SET views = views + 1 WHERE id = ${id}`;
}

/** DB 시각을 한국 시간으로 표시 */
export function formatDate(value: Date | string, withTime = false) {
  return new Date(value).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
