import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, Pencil, UserRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, getPost, incrementViews } from "@/lib/posts";
import { deletePost } from "@/app/actions/posts";
import { DeletePostButton } from "@/components/delete-post-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default async function PostPage({ params }: PageProps<"/posts/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const post = await getPost(id);
  if (!post) notFound();
  await incrementViews(id);
  post.views += 1;

  const user = await getCurrentUser();
  const isOwner = user?.id === post.author_id;
  // 작성 직후 1초 이상 지나서 저장된 경우만 "수정됨" 표시
  const edited =
    new Date(post.updated_at).getTime() - new Date(post.created_at).getTime() > 1000;

  return (
    <Card>
      <CardHeader className="grid gap-3">
        <CardTitle className="text-2xl break-words">{post.title}</CardTitle>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <UserRound className="size-4" />
            {post.author}
          </span>
          <span>
            {formatDate(post.created_at, true)}
            {edited && ` (수정됨 ${formatDate(post.updated_at, true)})`}
          </span>
          <span className="flex items-center gap-1">
            <Eye className="size-4" />
            {post.views}
          </span>
        </div>
      </CardHeader>
      <Separator />
      <CardContent className="min-h-48 py-6 whitespace-pre-wrap break-words leading-7">
        {post.content}
      </CardContent>
      <Separator />
      <CardFooter className="flex justify-between gap-2 pt-6">
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          <ArrowLeft />
          목록
        </Link>
        {isOwner && (
          <div className="flex gap-2">
            <Link href={`/posts/${id}/edit`} className={buttonVariants({ variant: "secondary" })}>
              <Pencil />
              수정
            </Link>
            <DeletePostButton action={deletePost.bind(null, id)} />
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
