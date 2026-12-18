import Link from "next/link";
import { PenLine, Search } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, listPosts, PAGE_SIZE } from "@/lib/posts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "cn";

export default async function BoardPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const requested = Number(sp.page);
  const user = await getCurrentUser();

  let page = Number.isInteger(requested) && requested > 0 ? requested : 1;
  let result = await listPosts(page, q);
  if (page > result.totalPages) {
    page = result.totalPages;
    result = await listPosts(page, q);
  }
  const { posts, total, totalPages } = result;

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="grid gap-1">
          <CardTitle className="text-xl">자유게시판</CardTitle>
          <CardDescription>
            {q ? `"${q}" 검색 결과 ` : "전체 글 "}
            {total}개
          </CardDescription>
        </div>
        <Link
          href={user ? "/posts/new" : "/login?next=/posts/new"}
          className={buttonVariants()}
        >
          <PenLine />
          글쓰기
        </Link>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form action="/" className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder="제목 또는 내용 검색" className="max-w-xs" />
          <Button type="submit" variant="outline">
            <Search />
            검색
          </Button>
        </form>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16 text-center">번호</TableHead>
              <TableHead>제목</TableHead>
              <TableHead className="w-28">작성자</TableHead>
              <TableHead className="w-28 text-center">작성일</TableHead>
              <TableHead className="w-16 text-center">조회</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {posts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  {q ? "검색 결과가 없습니다." : "아직 작성된 글이 없습니다. 첫 글을 남겨보세요!"}
                </TableCell>
              </TableRow>
            ) : (
              posts.map((post, i) => (
                <TableRow key={post.id}>
                  <TableCell className="text-center text-muted-foreground">
                    {total - (page - 1) * PAGE_SIZE - i}
                  </TableCell>
                  <TableCell className="max-w-0 truncate">
                    <Link href={`/posts/${post.id}`} className="font-medium hover:underline">
                      {post.title}
                    </Link>
                  </TableCell>
                  <TableCell className="truncate">{post.author}</TableCell>
                  <TableCell className="text-center text-muted-foreground">
                    {formatDate(post.created_at)}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">{post.views}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <nav className="flex justify-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <Link
                key={p}
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: p === page ? "default" : "outline", size: "icon-sm" }),
                )}
              >
                {p}
              </Link>
            ))}
          </nav>
        )}
      </CardContent>
    </Card>
  );
}
