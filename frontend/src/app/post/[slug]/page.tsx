import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { PostReaderClient } from "@/components/PostReaderClient";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = getServerSupabase();
  if (!supabase) return { title: "Story" };
  try {
    const { data } = await supabase
      .from("posts")
      .select("title,excerpt,cover_image_url,slug")
      .eq("slug", slug)
      .eq("status", "published")
      .neq("moderation_status", "hidden")
      .limit(1);
    const post = data?.[0];
    if (!post) return { title: "Story" };
    return {
      title: String(post.title),
      description: post.excerpt ? String(post.excerpt) : undefined,
      openGraph: {
        title: String(post.title),
        description: post.excerpt ? String(post.excerpt) : undefined,
        type: "article",
        images: post.cover_image_url ? [String(post.cover_image_url)] : undefined,
      },
      alternates: { canonical: `/post/${post.slug}` },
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
