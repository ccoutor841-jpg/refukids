// Login por nome de usuário para o administrador inicial e demais contas com username.
// A senha nunca é consultada nem armazenada por esta função: Supabase Auth faz a verificação
// e mantém somente o hash com salt. SUPABASE_SERVICE_ROLE_KEY permanece no ambiente da função.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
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

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  if (origin && allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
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
  if (origin && (allowedOrigins.length === 0 || allowedOrigins.includes(origin))) {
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
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !password || username.length > 80 || password.length > 256) {
      return new Response(JSON.stringify({ error: "Usuário ou senha inválidos." }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    // A consulta privilegiada ocorre somente no servidor e não revela o e-mail interno.
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("id")
      .eq("username", username)
      .eq("status", "active")
      .maybeSingle();

    if (profileError || !profile) {
      return new Response(JSON.stringify({ error: "Usuário ou senha inválidos." }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    const { data: userData, error: userError } =
      await adminClient.auth.admin.getUserById(profile.id);

    const email = userData?.user?.email;
    if (userError || !email) {
      return new Response(JSON.stringify({ error: "Usuário ou senha inválidos." }), {
        status: 401,
        headers: corsHeaders,
      });
    }

    // Supabase Auth valida a senha e emite a sessão. Nenhum hash é calculado no app.
    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return new Response(JSON.stringify({ error: "Usuário ou senha inválidos." }), {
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
        username,
      },
    }), {
      status: 200,
      headers: corsHeaders,
    });
  } catch {
    // Não registrar body, senha, e-mail ou chaves nos logs.
    return new Response(JSON.stringify({ error: "Não foi possível autenticar." }), {
      status: 400,
      headers: corsHeaders,
    });
  }
});
