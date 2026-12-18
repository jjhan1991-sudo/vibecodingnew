import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";

export type PostSummary = {
  id: number;
  title: string;
  author: string;
  views: number;
  created_at: string;
};

export type Post = PostSummary & {
  content: string;
  author_id: number;
  updated_at: string;
};

export const PAGE_SIZE = 10;

export async function listPosts(page: number, query: string) {
  await connection(); // 항상 요청 시점에 DB 조회
  const like = `%${query}%`;
  const where = query ? "WHERE p.title LIKE ? OR p.content LIKE ?" : "";
  const params = query ? [like, like] : [];

  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM posts p ${where}`)
    .get(...params) as { total: number };

  const posts = db
    .prepare(
      `SELECT p.id, p.title, u.username AS author, p.views, p.created_at
         FROM posts p JOIN users u ON u.id = p.author_id
         ${where}
        ORDER BY p.id DESC
        LIMIT ? OFFSET ?`,
    )
    .all(...params, PAGE_SIZE, (page - 1) * PAGE_SIZE) as PostSummary[];

  return { posts, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getPost(id: number): Promise<Post | undefined> {
  await connection();
  return db
    .prepare(
      `SELECT p.*, u.username AS author
         FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.id = ?`,
    )
    .get(id) as Post | undefined;
}

export function incrementViews(id: number) {
  db.prepare("UPDATE posts SET views = views + 1 WHERE id = ?").run(id);
}

/** DB에 저장된 UTC 시각을 한국 시간으로 표시 */
export function formatDate(utc: string, withTime = false) {
  const d = new Date(utc.replace(" ", "T") + "Z");
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
