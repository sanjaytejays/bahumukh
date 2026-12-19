import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { AuthorProfileClient } from "@/components/AuthorProfileClient";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const supabase = getServerSupabase();
  if (!supabase) return { title: `@${username}` };
  try {
    const { data } = await supabase
      .from("profiles")
      .select("display_name,username,bio")
      .eq("username", username)
      .limit(1);
    const profile = data?.[0];
    if (!profile) return { title: `@${username}` };
    return {
      title: `${profile.display_name} (@${profile.username})`,
      description: profile.bio ? String(profile.bio) : `Read stories by ${profile.display_name} on Bahumukh.`,
      alternates: { canonical: `/u/${profile.username}` },
    };
  } catch {
    return { title: `@${username}` };
  }
}

export default async function AuthorPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <AuthorProfileClient username={username} />;
}
