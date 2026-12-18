import { requireUser } from "@/lib/auth";
import { createPost } from "@/app/actions/posts";
import { PostForm } from "@/components/post-form";

export default async function NewPostPage() {
  await requireUser("/posts/new");
  return <PostForm heading="새 글 작성" submitLabel="등록" cancelHref="/" action={createPost} />;
}
