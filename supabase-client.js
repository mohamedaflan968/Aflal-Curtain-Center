let configPromise;
let clientPromise;
export function getSupabaseConfig() {
  if (!configPromise) configPromise = (async () => {
    try {
      const response = await fetch("/api/config", { cache: "no-store" });
      if (!response.ok) return null;
      const config = await response.json();
      if (!config.url || !config.anonKey) return null;
      return config;
    } catch {
      return null;
    }
  })();
  return configPromise;
}

export function getSupabase() {
  if (!clientPromise) clientPromise = (async () => {
    const config = await getSupabaseConfig();
    if (!config) return null;
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    return createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  })().catch((error) => {
    clientPromise = null;
    throw error;
  });
  return clientPromise;
}
