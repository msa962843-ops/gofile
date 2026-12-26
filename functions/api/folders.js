function makeSlug(len = 7) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function isHttpUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT f.slug, f.title, f.views, f.created_at, COUNT(v.id) AS total_videos
      FROM folders f
      LEFT JOIN videos v ON v.folder_slug = f.slug
      GROUP BY f.id
      ORDER BY f.id DESC
      LIMIT 100
    `).all();
    return Response.json(results || []);
  } catch (err) {
    return Response.json({ error: err.message || "Gagal memuat daftar." }, { status: 500 });
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const title = String(body?.title || "Daftar Video").trim().slice(0, 140) || "Daftar Video";
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    const items = rawItems
      .map((it, i) => ({
        title: String(it?.title || `Video ${i + 1}`).trim().slice(0, 160) || `Video ${i + 1}`,
        url: String(it?.url || "").trim()
      }))
      .filter((it) => isHttpUrl(it.url));

    if (!items.length) {
      return Response.json({ error: "Minimal 1 URL http(s) valid wajib diisi." }, { status: 400 });
    }

    const folderSlug = makeSlug(7);
    const statements = [
      env.DB.prepare("INSERT INTO folders (slug, title) VALUES (?, ?)").bind(folderSlug, title)
    ];

    for (const it of items) {
      statements.push(
        env.DB.prepare("INSERT INTO videos (folder_slug, title, url) VALUES (?, ?, ?)")
          .bind(folderSlug, it.title, it.url)
      );
    }

    await env.DB.batch(statements);

    return Response.json({
      ok: true,
      folder_slug: folderSlug,
      folder_url: `/f/${encodeURIComponent(folderSlug)}`,
      count: items.length
    }, { status: 201 });
  } catch (err) {
    return Response.json({ error: err.message || "Gagal menyimpan daftar." }, { status: 500 });
  }
}
