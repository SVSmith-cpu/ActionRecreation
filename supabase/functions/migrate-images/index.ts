import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") as string;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") as string;
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: services, error: selErr } = await admin
      .from("services")
      .select("id, image_url")
      .not("image_url", "is", null);

    if (selErr) return json({ error: selErr.message }, 500);

    const results: { id: string; status: string }[] = [];

    for (const s of services ?? []) {
      const url = s.image_url as string;
      if (url.includes("/storage/v1/object/public/service-images")) {
        results.push({ id: s.id, status: "already-migrated" });
        continue;
      }

      try {
        const upstream = await fetch(url, { redirect: "follow" });
        if (!upstream.ok) {
          results.push({ id: s.id, status: `fetch-failed-${upstream.status}` });
          continue;
        }
        const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
        const blob = await upstream.blob();
        const ext = contentType.includes("png")
          ? "png"
          : contentType.includes("webp")
          ? "webp"
          : "jpg";
        const path = `${s.id}.${ext}`;

        const { error: upErr } = await admin
          .storage
          .from("service-images")
          .upload(path, blob, { contentType, upsert: true });

        if (upErr) {
          results.push({ id: s.id, status: `upload-err-${upErr.message}` });
          continue;
        }

        const publicUrl = `${supabaseUrl}/storage/v1/object/public/service-images/${path}`;
        const { error: updErr } = await admin
          .from("services")
          .update({ image_url: publicUrl })
          .eq("id", s.id);

        if (updErr) {
          results.push({ id: s.id, status: `update-err-${updErr.message}` });
          continue;
        }
        results.push({ id: s.id, status: "migrated" });
      } catch (e) {
        results.push({ id: s.id, status: `err-${(e as Error).message}` });
      }
    }

    return json({ results });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
