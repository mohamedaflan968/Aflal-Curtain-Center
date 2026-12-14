let configPromise;
let clientPromise;

const SUPABASE_MODULE_URLS = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
  "https://esm.sh/@supabase/supabase-js@2",
];

async function loadCreateClient() {
  let lastError;
  for (const url of SUPABASE_MODULE_URLS) {
    try {
      const mod = await import(/* @vite-ignore */ url);
      if (mod?.createClient) return mod.createClient;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Could not load the Supabase library from the CDN.");
}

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
    const createClient = await loadCreateClient();
    return createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  })().catch((error) => {
    clientPromise = null;
    throw error;
  });
  return clientPromise;
}
