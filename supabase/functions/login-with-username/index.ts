// Autenticação por nome de usuário (admin) ou CPF (colaborador).
// A senha é sempre verificada pelo Supabase Auth; jamais é persistida por esta função.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cpfPepper = Deno.env.get("LOGIN_LOOKUP_HMAC_SECRET")!;
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const authClient = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const jsonHeaders = { "content-type": "application/json; charset=utf-8" };

async function hashCpfForLookup(cpf: string): Promise<string> {
  if (!cpfPepper) throw new Error("Login de CPF não configurado.");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(cpfPepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(cpf));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  if (origin && !allowedOrigins.includes(origin)) {
    return new Response(JSON.stringify({ error: "Origem não autorizada." }), {
      status: 403,
      headers: jsonHeaders,
    });
  }

  const corsHeaders: Record<string, string> = {
    ...jsonHeaders,
    "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "vary": "Origin",
  };
  if (origin && allowedOrigins.includes(origin)) {
    corsHeaders["access-control-allow-origin"] = origin;
  }

  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Método não permitido." }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  try {
    const body = await request.json();
    const identifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!identifier || !password || identifier.length > 80 || password.length > 256) {
      return new Response(JSON.stringify({ error: "Usuário/CPF ou senha inválidos." }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    let profile: { id: string; username: string; role: string; full_name: string } | null = null;
    const cpfDigits = identifier.replace(/\D/g, "");

    if (/^\d{11}$/.test(cpfDigits)) {
      const cpfHash = await hashCpfForLookup(cpfDigits);
      const { data, error } = await adminClient
        .from("profiles")
        .select("id, username, role, full_name")
        .eq("cpf_lookup_hash", cpfHash)
        .eq("status", "active")
        .maybeSingle();
      if (!error) profile = data;
    } else {
      const { data, error } = await adminClient
        .from("profiles")
        .select("id, username, role, full_name")
        .eq("username", identifier)
        .eq("status", "active")
        .maybeSingle();
      if (!error) profile = data;
    }

    if (!profile) {
      return new Response(JSON.stringify({ error: "Usuário/CPF ou senha inválidos." }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    const { data: userData, error: userError } =
      await adminClient.auth.admin.getUserById(profile.id);
    const email = userData?.user?.email;

    if (userError || !email) {
      return new Response(JSON.stringify({ error: "Usuário/CPF ou senha inválidos." }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return new Response(JSON.stringify({ error: "Usuário/CPF ou senha inválidos." }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in,
      token_type: data.session.token_type,
      user: {
        id: data.user.id,
        username: profile.username,
        role: profile.role,
        full_name: profile.full_name,
      },
    }), {
      status: 200,
      headers: corsHeaders,
    });
  } catch {
    // Não registrar body, senha, CPF, e-mail ou chaves nos logs.
    return new Response(JSON.stringify({ error: "Não foi possível autenticar." }), {
      status: 400,
      headers: corsHeaders,
    });
  }
});
