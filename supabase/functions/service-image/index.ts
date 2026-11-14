const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const jsonHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: jsonHeaders });
    }

    const rawUrl = new URL(req.url).searchParams.get("url");
    if (!rawUrl || rawUrl.length > 2048) {
      return new Response(JSON.stringify({ error: "Image URL is required" }), { status: 400, headers: jsonHeaders });
    }

    const imageUrl = new URL(rawUrl);
    if (
      imageUrl.protocol !== "https:" ||
      imageUrl.hostname !== "images.pexels.com" ||
      imageUrl.port ||
      !imageUrl.pathname.startsWith("/photos/")
    ) {
      return new Response(JSON.stringify({ error: "Image source is not allowed" }), { status: 400, headers: jsonHeaders });
    }

    const upstream = await fetch(imageUrl.toString(), { redirect: "manual" });
    const contentType = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || !contentType.startsWith("image/")) {
      return new Response(JSON.stringify({ error: "Image could not be loaded" }), { status: 502, headers: jsonHeaders });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Image could not be loaded" }), { status: 500, headers: jsonHeaders });
  }
});
