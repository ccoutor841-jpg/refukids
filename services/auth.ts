export type AuthRole = "admin" | "collaborator";

export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at: number;
  token_type: string;
  user: {
    id: string;
    username: string;
    role: AuthRole;
    full_name: string;
  };
};

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function requireSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("O acesso seguro ainda não foi conectado ao servidor. A configuração do banco Supabase está pendente.");
  }
}

export async function loginWithIdentifier(identifier: string, password: string): Promise<AuthSession> {
  requireSupabaseConfig();

  const response = await fetch(`${SUPABASE_URL}/functions/v1/login-with-username`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: SUPABASE_ANON_KEY!,
      authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ identifier, password }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || "Não foi possível entrar. Confira seus dados e tente novamente.");
  }

  return {
    ...payload,
    expires_at: Date.now() + Number(payload.expires_in ?? 3600) * 1000,
  } as AuthSession;
}

export async function refreshAuthSession(session: AuthSession): Promise<AuthSession | null> {
  try {
    requireSupabaseConfig();

    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: SUPABASE_ANON_KEY!,
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });

    if (!response.ok) return null;
    const payload = await response.json();

    return {
      ...session,
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
      expires_in: payload.expires_in,
      expires_at: Date.now() + Number(payload.expires_in ?? 3600) * 1000,
      token_type: payload.token_type ?? "bearer",
    };
  } catch {
    return null;
  }
}
