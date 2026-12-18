"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getPost } from "@/lib/posts";

export type PostFormState =
  | { error?: string; title?: string; content?: string }
  | undefined;

function readFields(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  if (!title) return { error: "제목을 입력해 주세요.", title, content };
  if (title.length > 100) return { error: "제목은 100자 이내로 입력해 주세요.", title, content };
  if (!content) return { error: "내용을 입력해 주세요.", title, content };
  return { title, content };
}

export async function createPost(_prev: PostFormState, formData: FormData): Promise<PostFormState> {
  const user = await requireUser("/posts/new");
  const fields = readFields(formData);
  if ("error" in fields) return fields;

  const result = db
    .prepare("INSERT INTO posts (title, content, author_id) VALUES (?, ?, ?)")
    .run(fields.title, fields.content, user.id);

  revalidatePath("/");
  redirect(`/posts/${result.lastInsertRowid}`);
}

export async function updatePost(
  id: number,
  _prev: PostFormState,
  formData: FormData,
): Promise<PostFormState> {
  const user = await requireUser(`/posts/${id}/edit`);
  const post = await getPost(id);
  if (!post) return { error: "게시글을 찾을 수 없습니다." };
  if (post.author_id !== user.id) return { error: "본인이 작성한 글만 수정할 수 있습니다." };

  const fields = readFields(formData);
  if ("error" in fields) return fields;

  db.prepare(
    "UPDATE posts SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?",
  ).run(fields.title, fields.content, id);

  revalidatePath("/");
  revalidatePath(`/posts/${id}`);
  redirect(`/posts/${id}`);
}

export async function deletePost(id: number) {
  const user = await requireUser(`/posts/${id}`);
  const post = await getPost(id);
  if (!post || post.author_id !== user.id) redirect(`/posts/${id}`);

  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
  revalidatePath("/");
  redirect("/");
}
