export async function onRequestGet({ request, env }) {
  try {
    const slug = (new URL(request.url).searchParams.get("slug") || "").trim();
    if (!slug || !/^[a-zA-Z0-9_-]{3,32}$/.test(slug)) {
      return Response.json({ error: "Slug folder tidak valid." }, { status: 400 });
    }

    const folder = await env.DB.prepare(
      "SELECT slug, title, description, cover_url, views, created_at FROM folders WHERE slug = ? LIMIT 1"
    ).bind(slug).first();

    if (!folder) {
      return Response.json({ error: "Folder tidak ditemukan." }, { status: 404 });
    }

    await env.DB.prepare("UPDATE folders SET views = views + 1 WHERE slug = ?")
      .bind(slug)
      .run();

    const { results: videos } = await env.DB.prepare(
      "SELECT id, title, url, created_at FROM videos WHERE folder_slug = ? ORDER BY id ASC"
    ).bind(slug).all();

    return Response.json({
      ...folder,
      views: Number(folder.views || 0) + 1,
      videos: videos || []
    });
  } catch (err) {
    return Response.json({ error: err.message || "Gagal memuat folder." }, { status: 500 });
  }
}
