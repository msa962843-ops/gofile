const escAttr = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export async function onRequestGet({ request, env, params }) {
  const rawSlug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const slug = String(rawSlug || "").trim();

  if (!slug) {
    return new Response("Slug folder wajib ada.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  const assetRes = await env.ASSETS.fetch(new URL("/f.html", request.url));
  let html = await assetRes.text();

  const folder = await env.DB.prepare(
    "SELECT slug, title, description, cover_url FROM folders WHERE slug = ? LIMIT 1"
  )
    .bind(slug)
    .first()
    .catch(() => null);

  const origin = new URL(request.url).origin;
  const pageUrl = `${origin}/f/${encodeURIComponent(slug)}`;
  const title = folder?.title || "Daftar Video";
  const desc = folder?.description || "Kumpulan video siap diputar.";
  const coverUrl = folder?.cover_url || "";
  const cardType = coverUrl ? "summary_large_image" : "summary";

  const metaTags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escAttr(pageUrl)}" />`,
    `<meta property="og:title" content="${escAttr(title)}" />`,
    `<meta property="og:description" content="${escAttr(desc)}" />`,
    `<meta name="twitter:card" content="${cardType}" />`,
    `<meta name="twitter:title" content="${escAttr(title)}" />`,
    `<meta name="twitter:description" content="${escAttr(desc)}" />`,
    coverUrl
      ? `<meta property="og:image" content="${escAttr(coverUrl)}" />\n  <meta name="twitter:image" content="${escAttr(coverUrl)}" />`
      : ""
  ]
    .filter(Boolean)
    .join("\n  ");

  html = html.replace(
    /<title>.*?<\/title>/i,
    `<title>${escAttr(title)}</title>\n  ${metaTags}`
  );

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}
