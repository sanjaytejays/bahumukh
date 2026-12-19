import type { Metadata } from "next";
import { AuthorProfileClient } from "@/components/AuthorProfileClient";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  try {
    const res = await fetch(`${API_URL}/api/profiles/${encodeURIComponent(username)}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return { title: `@${username}` };
    const profile = await res.json();
    return {
      title: `${profile.display_name} (@${profile.username})`,
      description: profile.bio || `Read stories by ${profile.display_name} on Bahumukh.`,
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
