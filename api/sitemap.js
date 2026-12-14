function getOrigin(req) {
  const forwarded = String(req.headers["x-forwarded-host"] || req.headers.host || process.env.VERCEL_URL || "").split(",")[0].trim();
  if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(forwarded)) return "https://example.invalid";
  return `${/^localhost(?::|$)/i.test(forwarded) ? "http" : "https"}://${forwarded}`;
}

module.exports = function sitemapHandler(req, res) {
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  const origin = getOrigin(req);
  const pages = ["/", "/work.html", "/Photo.html", "/vedio.html", "/contact.html"];
  const entries = pages.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join("\n");
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`);
};
