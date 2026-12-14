// Public Supabase project values. The publishable key is safe for browser use and
// is already sent to the browser by this endpoint; it is constrained by RLS.
// Vercel environment variables, when set, take priority over these defaults.
const DEFAULT_SUPABASE_URL = "https://raxkiusyudzsyzncjoka.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_zP8aA1PfYzXJ8oLvXBmT9Q_pGeAYsdN";

module.exports = function configHandler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const url = process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  return res.status(200).json({ url, anonKey });
};
