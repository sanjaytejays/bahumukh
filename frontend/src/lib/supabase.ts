import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

function isConfigured(url: string, key: string): boolean {
  if (!url || !key) return false;
  if (key.toLowerCase().startsWith("your-") || key.toLowerCase().includes("placeholder")) {
    return false;
  }
  return url.startsWith("http://") || url.startsWith("https://");
}

export const isSupabaseConfigured = isConfigured(supabaseUrl, supabaseAnonKey);

let cachedClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}
