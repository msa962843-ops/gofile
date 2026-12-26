export async function onRequestGet({ request, env }) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) {
    return Response.json({ error: "Slug folder wajib ada." }, { status: 400 });
  }

  const folder = await env.DB.prepare(
    "SELECT slug, title, views, created_at FROM folders WHERE slug = ? LIMIT 1"
  ).bind(slug).first();

  if (!folder) {
    return Response.json({ error: "Folder tidak ditemukan." }, { status: 404 });
  }

  await env.DB.prepare("UPDATE folders SET views = views + 1 WHERE slug = ?").bind(slug).run();

  const { results: videos } = await env.DB.prepare(
    "SELECT slug, title, url, views, created_at FROM videos WHERE folder_slug = ? ORDER BY id ASC"
  ).bind(slug).all();

  return Response.json({
    ...folder,
    views: Number(folder.views || 0) + 1,
    videos
  });
}
