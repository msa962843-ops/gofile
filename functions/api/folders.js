function makeSlug(length = 7) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => chars[b % chars.length]).join("");
}

function isValidHttpUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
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
    return Response.json(results);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const folderTitle = String(body.title || "Daftar Video").trim().slice(0, 140);
    const items = Array.isArray(body.items) ? body.items : [];

    const valid = items
      .map((it, i) => ({
        title: String(it?.title || `Video ${i + 1}`).trim().slice(0, 160),
        url: String(it?.url || "").trim()
      }))
      .filter(it => it.url && isValidHttpUrl(it.url));

    if (!valid.length) {
      return Response.json({ error: "Masukkan minimal 1 URL http(s) yang valid." }, { status: 400 });
    }

    const folderSlug = makeSlug(7);
    const statements = [
      env.DB.prepare("INSERT INTO folders (slug, title) VALUES (?, ?)").bind(folderSlug, folderTitle)
    ];

    const createdVideos = [];
    for (const item of valid) {
      const videoSlug = makeSlug(7);
      statements.push(
        env.DB.prepare(
          "INSERT INTO videos (folder_slug, slug, title, url) VALUES (?, ?, ?, ?)"
        ).bind(folderSlug, videoSlug, item.title, item.url)
      );
      createdVideos.push({ slug: videoSlug, title: item.title, share_path: `/v/${videoSlug}` });
    }

    await env.DB.batch(statements);

    return Response.json({
      ok: true,
      folder_slug: folderSlug,
      folder_path: `/f/${folderSlug}`,
      count: createdVideos.length,
      videos: createdVideos
    }, { status: 201 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
