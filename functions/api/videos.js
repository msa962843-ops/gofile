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
    const { results } = await env.DB.prepare(
      "SELECT id, slug, title, url, views, created_at FROM videos ORDER BY id DESC LIMIT 200"
    ).all();
    return Response.json(results);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const rawList = Array.isArray(body.items) ? body.items : [body];

    const valid = rawList
      .map(item => ({
        title: String(item?.title || "").trim(),
        url: String(item?.url || "").trim()
      }))
      .filter(item => item.title && isValidHttpUrl(item.url));

    if (!valid.length) {
      return Response.json(
        { error: "Tidak ada judul/URL http(s) yang valid." },
        { status: 400 }
      );
    }

    const statements = [];
    const created = [];

    for (const item of valid) {
      const slug = makeSlug(7);
      statements.push(
        env.DB.prepare("INSERT INTO videos (slug, title, url) VALUES (?, ?, ?)")
          .bind(slug, item.title, item.url)
      );
      created.push({ slug, title: item.title, share_path: `/v/${slug}` });
    }

    await env.DB.batch(statements);

    return Response.json(
      { count: created.length, items: created },
      { status: 201 }
    );
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
