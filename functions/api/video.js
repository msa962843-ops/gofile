export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug");
  const isStream = url.searchParams.get("stream") === "1";

  if (!slug) {
    return Response.json({ error: "Slug wajib ada." }, { status: 400 });
  }

  const row = await env.DB.prepare(
    "SELECT * FROM videos WHERE slug = ? LIMIT 1"
  ).bind(slug).first();

  if (!row) {
    return Response.json({ error: "Video tidak ditemukan." }, { status: 404 });
  }

  // Mode Streaming Video dari R2
  if (isStream) {
    const object = await env.BUCKET.get(row.r2_key, {
      range: request.headers
    });

    if (!object) {
      return new Response("File tidak ditemukan di R2", { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Content-Type", row.mime_type || "video/mp4");

    if (url.searchParams.get("download") === "1") {
      headers.set("Content-Disposition", `attachment; filename="${row.title}.mp4"`);
    }

    const status = object.range ? 206 : 200;
    if (object.range) {
      const start = object.range.offset;
      const end = start + object.range.length - 1;
      headers.set("Content-Range", `bytes ${start}-${end}/${object.size}`);
    }

    return new Response(object.body, { status, headers });
  }

  // Mode Metadata + Tambah Views
  await env.DB.prepare("UPDATE videos SET views = views + 1 WHERE slug = ?")
    .bind(slug)
    .run();

  return Response.json({
    slug: row.slug,
    title: row.title,
    size_bytes: row.size_bytes,
    views: (row.views || 0) + 1,
    stream_url: `/api/video?slug=${row.slug}&stream=1`,
    download_url: `/api/video?slug=${row.slug}&stream=1&download=1`
  });
}

export async function onRequestDelete({ request, env }) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) return Response.json({ error: "Slug wajib ada." }, { status: 400 });

  const row = await env.DB.prepare("SELECT r2_key FROM videos WHERE slug = ?")
    .bind(slug)
    .first();

  if (row) {
    await env.BUCKET.delete(row.r2_key);
    await env.DB.prepare("DELETE FROM videos WHERE slug = ?").bind(slug).run();
  }

  return Response.json({ ok: true });
}
