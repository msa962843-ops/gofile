export async function onRequestGet({ request, env }) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) {
    return Response.json({ error: "Slug wajib ada." }, { status: 400 });
  }

  const row = await env.DB.prepare(
    "SELECT id, slug, title, url, views, created_at FROM videos WHERE slug = ? LIMIT 1"
  ).bind(slug).first();

  if (!row) {
    return Response.json({ error: "Video tidak ditemukan." }, { status: 404 });
  }

  await env.DB.prepare("UPDATE videos SET views = views + 1 WHERE slug = ?")
    .bind(slug)
    .run();

  return Response.json({ ...row, views: Number(row.views || 0) + 1 });
}

export async function onRequestDelete({ request, env }) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) {
    return Response.json({ error: "Slug wajib ada." }, { status: 400 });
  }

  await env.DB.prepare("DELETE FROM videos WHERE slug = ?").bind(slug).run();
  return Response.json({ ok: true });
}
