export async function onRequestGet({ request, env, params }) {
  const rawSlug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const slug = String(rawSlug || "").trim();

  if (!slug) {
    return new Response("Slug folder wajib ada.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  return env.ASSETS.fetch(new URL("/f.html", request.url));
}
