import type { Metadata } from "next";
import { PostReaderClient } from "@/components/PostReaderClient";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const res = await fetch(`${API_URL}/api/posts/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return { title: "Story" };
    const post = await res.json();
    return {
      title: post.title,
      description: post.excerpt || undefined,
      openGraph: {
        title: post.title,
        description: post.excerpt || undefined,
        type: "article",
        images: post.cover_image_url ? [post.cover_image_url] : undefined,
      },
      alternates: {
        canonical: `/post/${post.slug}`,
      },
    };
  } catch {
    return { title: "Story" };
  }
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PostReaderClient slug={slug} />;
}
