const MAX_BYTES = 95 * 1024 * 1024; // Batas aman request Cloudflare (~95 MB)

function makeSlug(len = 7) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => chars[b % chars.length]).join("");
}

export async function onRequestPost({ request, env }) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return Response.json({ error: "File video tidak ditemukan." }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return Response.json(
        { error: "Ukuran file maksimal 95 MB per video." },
        { status: 413 }
      );
    }

    const mimeType = file.type || "video/mp4";
    if (!mimeType.startsWith("video/")) {
      return Response.json({ error: "Hanya file video yang diizinkan." }, { status: 400 });
    }

    const slug = makeSlug(7);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
    const r2Key = `videos/${slug}-${safeName}`;
    const title = file.name.replace(/\.[^.]+$/, "");

    // Simpan file ke Cloudflare R2
    await env.BUCKET.put(r2Key, file.stream(), {
      httpMetadata: { contentType: mimeType }
    });

    // Simpan metadata ke Cloudflare D1
    await env.DB.prepare(
      `INSERT INTO videos (slug, title, r2_key, mime_type, size_bytes)
       VALUES (?, ?, ?, ?, ?)`
    ).bind(slug, title, r2Key, mimeType, file.size).run();

    return Response.json(
      { ok: true, slug, title, share_path: `/v/${slug}` },
      { status: 201 }
    );
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    "SELECT slug, title, size_bytes, views, created_at FROM videos ORDER BY id DESC LIMIT 100"
  ).all();
  return Response.json(results);
}
