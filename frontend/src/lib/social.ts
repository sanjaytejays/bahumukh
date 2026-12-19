import { getSupabaseBrowserClient } from "./supabase";
import { inspectText } from "./moderation";
import { ApiError } from "./api";
import type {
  AuthorSummary,
  FollowCounts,
  LanguageCode,
  MomentGroup,
  MomentItem,
  NotificationItem,
  ThoughtItem,
} from "./types";

function db() {
  const client = getSupabaseBrowserClient();
  if (!client) throw new ApiError("Supabase is not configured.", 503);
  return client;
}

async function getCurrentUserId(): Promise<string | null> {
  const { data } = await db().auth.getUser();
  return data.user?.id ?? null;
}

async function requireUserId(): Promise<string> {
  const uid = await getCurrentUserId();
  if (!uid) throw new ApiError("Please sign in to continue.", 401);
  return uid;
}

function anonAuthor(pseudonym?: string | null): AuthorSummary {
  return {
    id: "anonymous",
    username: "anonymous",
    display_name: (pseudonym || "").trim() || "Anonymous Contributor",
    bio: "Posting pseudonymously on Bahumukh.",
    avatar_url: null,
    website_url: null,
    is_anonymous: true,
  };
}

async function loadAuthors(ids: string[]): Promise<Map<string, AuthorSummary>> {
  const map = new Map<string, AuthorSummary>();
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return map;
  const { data } = await db()
    .from("profiles")
    .select("id,username,display_name,bio,avatar_url,website_url")
    .in("id", unique);
  for (const a of data || []) {
    map.set(String(a.id), {
      id: String(a.id),
      username: String(a.username),
      display_name: String(a.display_name),
      bio: String(a.bio || ""),
      avatar_url: a.avatar_url ? String(a.avatar_url) : null,
      website_url: a.website_url ? String(a.website_url) : null,
    });
  }
  return map;
}

export const social = {
  // -------------------------------------------------------------------------
  // MOMENTS (6-hour ephemeral Stories / Status)
  // -------------------------------------------------------------------------
  listActiveMomentGroups: async (): Promise<MomentGroup[]> => {
    const client = db();
    const uid = await getCurrentUserId();
    const nowIso = new Date().toISOString();
    const { data, error } = await client
      .from("moments")
      .select("*")
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: true });
    if (error) throw new ApiError(error.message);

    const rows = (data || []) as Array<Record<string, unknown>>;
    if (!rows.length) return [];

    const authors = await loadAuthors(rows.map((r) => String(r.author_id)));
    const seenIds = new Set<string>();
    if (uid) {
      const { data: vData } = await client
        .from("moment_views")
        .select("moment_id")
        .eq("viewer_id", uid)
        .in("moment_id", rows.map((r) => String(r.id)));
      for (const v of vData || []) seenIds.add(String(v.moment_id));
    }

    const grouped = new Map<string, MomentGroup>();
    for (const r of rows) {
      const aid = String(r.author_id);
      const author = authors.get(aid) || {
        id: aid, username: "member", display_name: "Member", bio: "", avatar_url: null, website_url: null,
      };
      const item: MomentItem = {
        id: String(r.id),
        media_type: String(r.media_type) === "image" ? "image" : "text",
        media_url: r.media_url ? String(r.media_url) : null,
        caption: String(r.caption || ""),
        bg_color: String(r.bg_color || "#491531"),
        views_count: Number(r.views_count || 0),
        created_at: String(r.created_at),
        expires_at: String(r.expires_at),
        author,
        viewed_by_me: seenIds.has(String(r.id)),
      };
      const existing = grouped.get(aid);
      if (existing) {
        existing.moments.push(item);
        if (!item.viewed_by_me) existing.has_unseen = true;
      } else {
        grouped.set(aid, { author, moments: [item], has_unseen: !item.viewed_by_me });
      }
    }

    const result = [...grouped.values()];
    if (uid) {
      result.sort((a, b) => (a.author.id === uid ? -1 : b.author.id === uid ? 1 : 0));
    }
    return result;
  },

  createMoment: async (input: {
    media_type: "text" | "image";
    media_url?: string | null;
    caption: string;
    bg_color: string;
  }): Promise<void> => {
    const uid = await requireUserId();
    const mod = inspectText(input.caption);
    if (mod.severe) throw new ApiError(`Moment blocked: ${mod.note}`, 400);
    const expiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
    const { error } = await db().from("moments").insert({
      author_id: uid,
      media_type: input.media_type,
      media_url: input.media_url || null,
      caption: input.caption.trim(),
      bg_color: input.bg_color || "#491531",
      expires_at: expiresAt,
    });
    if (error) throw new ApiError(error.message);
  },

  markMomentViewed: async (momentId: string): Promise<void> => {
    const uid = await getCurrentUserId();
    if (!uid) return;
    await db()
      .from("moment_views")
      .upsert({ moment_id: momentId, viewer_id: uid }, { onConflict: "moment_id,viewer_id", ignoreDuplicates: true });
  },

  deleteMoment: async (momentId: string): Promise<void> => {
    const uid = await requireUserId();
    const { error } = await db().from("moments").delete().eq("id", momentId).eq("author_id", uid);
    if (error) throw new ApiError(error.message);
  },

  // -------------------------------------------------------------------------
  // THOUGHTS (short-form social posts, replies, likes, reposts)
  // -------------------------------------------------------------------------
  listThoughts: async (opts: {
    parentId?: string | null;
    authorUsername?: string;
    followingOnly?: boolean;
    language?: LanguageCode;
    query?: string;
    limit?: number;
  } = {}): Promise<ThoughtItem[]> => {
    const client = db();
    const uid = await getCurrentUserId();
    let req = client
      .from("thoughts")
      .select("*")
      .neq("moderation_status", "hidden")
      .order("created_at", { ascending: Boolean(opts.parentId) })
      .limit(opts.limit ?? 40);

    if (opts.parentId) {
      req = req.eq("parent_id", opts.parentId);
    } else {
      req = req.is("parent_id", null);
    }

    if (opts.language) req = req.eq("language", opts.language);

    if (opts.authorUsername) {
      const { data: prof } = await client.from("profiles").select("id").eq("username", opts.authorUsername).limit(1);
      if (!prof?.[0]?.id) return [];
      req = req.eq("author_id", prof[0].id).eq("is_anonymous", false);
    }

    if (opts.followingOnly) {
      if (!uid) return [];
      const { data: fRows } = await client.from("follows").select("following_id").eq("follower_id", uid);
      const ids = (fRows || []).map((r) => String(r.following_id));
      if (!ids.length) return [];
      req = req.in("author_id", [...ids, uid]);
    }

    if (opts.query?.trim()) {
      req = req.ilike("content", `%${opts.query.trim()}%`);
    }

    const { data, error } = await req;
    if (error) throw new ApiError(error.message);
    const rows = (data || []) as Array<Record<string, unknown>>;
    if (!rows.length) return [];

    const repostIds = [...new Set(rows.map((r) => r.repost_of_id).filter(Boolean).map(String))];
    const repostRowsMap = new Map<string, Record<string, unknown>>();
    if (repostIds.length) {
      const { data: rData } = await client.from("thoughts").select("*").in("id", repostIds);
      for (const rr of (rData || []) as Array<Record<string, unknown>>) {
        repostRowsMap.set(String(rr.id), rr);
      }
    }

    const allAuthorIds = [
      ...rows.map((r) => String(r.author_id)),
      ...[...repostRowsMap.values()].map((r) => String(r.author_id)),
    ];
    const authors = await loadAuthors(allAuthorIds);

    const likedSet = new Set<string>();
    if (uid) {
      const { data: lData } = await client
        .from("thought_likes")
        .select("thought_id")
        .eq("user_id", uid)
        .in("thought_id", rows.map((r) => String(r.id)));
      for (const l of lData || []) likedSet.add(String(l.thought_id));
    }

    const mapRow = (r: Record<string, unknown>, includeRepost: boolean): ThoughtItem => {
      const isAnon = Boolean(r.is_anonymous);
      const repId = r.repost_of_id ? String(r.repost_of_id) : null;
      const repRow = includeRepost && repId ? repostRowsMap.get(repId) : undefined;
      return {
        id: String(r.id),
        content: String(r.content),
        language: (String(r.language || "en") as LanguageCode),
        image_url: r.image_url ? String(r.image_url) : null,
        parent_id: r.parent_id ? String(r.parent_id) : null,
        repost_of_id: repId,
        is_anonymous: isAnon,
        pseudonym: r.pseudonym ? String(r.pseudonym) : null,
        likes_count: Number(r.likes_count || 0),
        replies_count: Number(r.replies_count || 0),
        reposts_count: Number(r.reposts_count || 0),
        created_at: String(r.created_at),
        author: isAnon
          ? anonAuthor(r.pseudonym ? String(r.pseudonym) : null)
          : authors.get(String(r.author_id)) || {
              id: String(r.author_id), username: "writer", display_name: "Writer", bio: "", avatar_url: null, website_url: null,
            },
        liked_by_me: likedSet.has(String(r.id)),
        reposted_thought: repRow ? mapRow(repRow, false) : null,
      };
    };

    return rows.map((r) => mapRow(r, true));
  },

  createThought: async (input: {
    content: string;
    language?: LanguageCode;
    image_url?: string | null;
    parent_id?: string | null;
    repost_of_id?: string | null;
    is_anonymous?: boolean;
    pseudonym?: string | null;
  }): Promise<void> => {
    const uid = await requireUserId();
    const mod = inspectText(input.content, input.pseudonym);
    if (mod.severe) throw new ApiError(`Thought blocked: ${mod.note}`, 400);
    const { error } = await db().from("thoughts").insert({
      author_id: uid,
      content: input.content.trim(),
      language: input.language || "en",
      image_url: input.image_url || null,
      parent_id: input.parent_id || null,
      repost_of_id: input.repost_of_id || null,
      is_anonymous: Boolean(input.is_anonymous),
      pseudonym: input.is_anonymous ? (input.pseudonym || "").trim() || "Anonymous Contributor" : null,
      moderation_status: mod.flagged ? "flagged" : "approved",
    });
    if (error) throw new ApiError(error.message);
  },

  toggleThoughtLike: async (thoughtId: string): Promise<{ active: boolean; count: number }> => {
    const uid = await requireUserId();
    const client = db();
    const { data: existing } = await client
      .from("thought_likes")
      .select("thought_id")
      .eq("thought_id", thoughtId)
      .eq("user_id", uid)
      .limit(1);
    let active: boolean;
    if (existing?.length) {
      await client.from("thought_likes").delete().eq("thought_id", thoughtId).eq("user_id", uid);
      active = false;
    } else {
      await client.from("thought_likes").insert({ thought_id: thoughtId, user_id: uid });
      active = true;
    }
    const { data: row } = await client.from("thoughts").select("likes_count").eq("id", thoughtId).single();
    return { active, count: Number(row?.likes_count || 0) };
  },

  deleteThought: async (thoughtId: string): Promise<void> => {
    const uid = await requireUserId();
    const { error } = await db().from("thoughts").delete().eq("id", thoughtId).eq("author_id", uid);
    if (error) throw new ApiError(error.message);
  },

  // -------------------------------------------------------------------------
  // FOLLOWS & DISCOVERY
  // -------------------------------------------------------------------------
  getFollowCounts: async (profileId: string): Promise<FollowCounts> => {
    const client = db();
    const [{ count: followers }, { count: following }] = await Promise.all([
      client.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", profileId),
      client.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", profileId),
    ]);
    return { followers: followers || 0, following: following || 0 };
  },

  isFollowing: async (targetProfileId: string): Promise<boolean> => {
    const uid = await getCurrentUserId();
    if (!uid || uid === targetProfileId) return false;
    const { data } = await db()
      .from("follows")
      .select("follower_id")
      .eq("follower_id", uid)
      .eq("following_id", targetProfileId)
      .limit(1);
    return Boolean(data?.length);
  },

  getFollowingIds: async (): Promise<string[]> => {
    const uid = await getCurrentUserId();
    if (!uid) return [];
    const { data } = await db().from("follows").select("following_id").eq("follower_id", uid);
    return (data || []).map((r) => String(r.following_id));
  },

  toggleFollow: async (targetProfileId: string): Promise<boolean> => {
    const uid = await requireUserId();
    if (uid === targetProfileId) throw new ApiError("You cannot follow yourself.", 400);
    const client = db();
    const { data: existing } = await client
      .from("follows")
      .select("follower_id")
      .eq("follower_id", uid)
      .eq("following_id", targetProfileId)
      .limit(1);
    if (existing?.length) {
      await client.from("follows").delete().eq("follower_id", uid).eq("following_id", targetProfileId);
      return false;
    }
    await client.from("follows").insert({ follower_id: uid, following_id: targetProfileId });
    return true;
  },

  listPeople: async (limit = 12): Promise<Array<AuthorSummary & { is_following: boolean }>> => {
    const client = db();
    const uid = await getCurrentUserId();
    const { data } = await client
      .from("profiles")
      .select("id,username,display_name,bio,avatar_url,website_url")
      .order("created_at", { ascending: false })
      .limit(limit);
    const followingSet = new Set(await social.getFollowingIds());
    return (data || [])
      .filter((p) => String(p.id) !== uid)
      .map((p) => ({
        id: String(p.id),
        username: String(p.username),
        display_name: String(p.display_name),
        bio: String(p.bio || ""),
        avatar_url: p.avatar_url ? String(p.avatar_url) : null,
        website_url: p.website_url ? String(p.website_url) : null,
        is_following: followingSet.has(String(p.id)),
      }));
  },

  // -------------------------------------------------------------------------
  // NOTIFICATIONS
  // -------------------------------------------------------------------------
  listNotifications: async (): Promise<NotificationItem[]> => {
    const uid = await requireUserId();
    const { data, error } = await db()
      .from("notifications")
      .select("*")
      .eq("recipient_id", uid)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new ApiError(error.message);
    return (data || []).map((n) => ({
      id: String(n.id),
      type: n.type as NotificationItem["type"],
      entity_id: n.entity_id ? String(n.entity_id) : null,
      message: String(n.message),
      is_read: Boolean(n.is_read),
      created_at: String(n.created_at),
    }));
  },

  getUnreadCount: async (): Promise<number> => {
    const uid = await getCurrentUserId();
    if (!uid) return 0;
    const { count } = await db()
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", uid)
      .eq("is_read", false);
    return count || 0;
  },

  markAllNotificationsRead: async (): Promise<void> => {
    const uid = await requireUserId();
    await db().from("notifications").update({ is_read: true }).eq("recipient_id", uid).eq("is_read", false);
  },
};
