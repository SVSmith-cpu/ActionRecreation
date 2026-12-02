import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const jsonHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const adminClient = createClient(supabaseUrl, serviceRoleKey);

const response = (body: Record<string, unknown>, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: jsonHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ error: "Method not allowed" }, 405);
  }

  try {
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return response({ error: "Unauthorized" }, 401);

    const { data: authData, error: authError } = await adminClient.auth.getUser(token);
    if (authError || !authData.user) return response({ error: "Unauthorized" }, 401);

    const { data: actorProfile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();
    const actorRole = actorProfile?.role;
    if (actorRole !== "admin" && actorRole !== "super_admin") {
      return response({ error: "Not allowed" }, 403);
    }

    const body = await req.json() as { targetId?: unknown; email?: unknown; password?: unknown };
    const targetId = typeof body.targetId === "string" ? body.targetId : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : undefined;
    const password = typeof body.password === "string" ? body.password : undefined;
    if (!targetId || (email === undefined && password === undefined)) {
      return response({ error: "Invalid request" }, 400);
    }

    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("id, role")
      .eq("id", targetId)
      .maybeSingle();
    if (!targetProfile) return response({ error: "User not found" }, 404);

    const isSelf = targetId === authData.user.id;
    const canManageTarget = isSelf
      || actorRole === "super_admin"
      || (actorRole === "admin" && targetProfile.role === "contractor");
    if (!canManageTarget) return response({ error: "Not allowed" }, 403);

    if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response({ error: "Invalid email" }, 400);
    }

    if (password !== undefined) {
      if (!password || password.length < 8) return response({ error: "Invalid password" }, 400);
      if (targetProfile.role === "super_admin" && !isSelf) {
        return response({ error: "Super administrator password can only be changed by the account owner" }, 403);
      }
    }

    const updates: { email?: string; email_confirm?: boolean; password?: string } = {};
    if (email !== undefined) {
      updates.email = email;
      updates.email_confirm = true;
    }
    if (password !== undefined) updates.password = password;

    const { data: updated, error: updateError } = await adminClient.auth.admin.updateUserById(targetId, updates);
    if (updateError || !updated.user) return response({ error: "Could not update account" }, 400);

    if (email !== undefined) {
      const { error: profileError } = await adminClient
        .from("profiles")
        .update({ email })
        .eq("id", targetId);
      if (profileError) return response({ error: "Could not update account" }, 400);
    }

    return response({ email: updated.user.email ?? email ?? "" });
  } catch {
    return response({ error: "Could not update account" }, 500);
  }
});
