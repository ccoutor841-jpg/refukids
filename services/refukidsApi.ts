import type { AuthSession } from "@/services/auth";

export type Room = { id: string; name: string };

export type ChildRecord = {
  id: string;
  child_number: number;
  room_id: string;
  name: string;
  guardian_name: string;
  guardian_phone: string;
  photo_path: string;
  photo_url?: string;
  delivery_photo_path: string | null;
  delivery_photo_url?: string;
  status: "waiting" | "delivered";
  created_by: string;
  created_at: string;
  delivered_by: string | null;
  delivered_at: string | null;
};

export type CollaboratorProfile = {
  id: string;
  username: string;
  full_name: string;
  contact_phone: string | null;
  role: "admin" | "collaborator";
  status: "pending" | "active" | "blocked";
  created_at: string;
};

export type AuditEvent = {
  id: number;
  child_id: string;
  room_id: string;
  actor_id: string;
  action: "child_registered" | "child_delivered" | "child_updated";
  details: Record<string, unknown>;
  created_at: string;
};

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const BUCKET = "refukids-photos";

function getConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("O banco compartilhado ainda não foi configurado. Conecte o projeto Supabase antes de usar os cadastros.");
  }
  return { url: SUPABASE_URL.replace(/\/$/, ""), key: SUPABASE_ANON_KEY };
}

function headers(session: AuthSession, extra: Record<string, string> = {}) {
  const { key } = getConfig();
  return {
    apikey: key,
    authorization: `Bearer ${session.access_token}`,
    ...extra,
  };
}

async function readResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente.");
    if (response.status === 403) throw new Error("Seu perfil não tem permissão para esta sala ou operação.");
    throw new Error(payload?.message || payload?.error || "Não foi possível concluir a operação.");
  }
  return payload as T;
}

function encodeStoragePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function uploadPhoto(session: AuthSession, path: string, file: Blob, mimeType: string) {
  const { url } = getConfig();
  const response = await fetch(`${url}/storage/v1/object/${BUCKET}/${encodeStoragePath(path)}`, {
    method: "POST",
    headers: headers(session, {
      "content-type": mimeType || "image/jpeg",
      "x-upsert": "false",
    }),
    body: file,
  });
  await readResponse(response);
}

async function removePhoto(session: AuthSession, path: string) {
  const { url } = getConfig();
  await fetch(`${url}/storage/v1/object/${BUCKET}/${encodeStoragePath(path)}`, {
    method: "DELETE",
    headers: headers(session),
  });
}

async function signedPhotoUrl(session: AuthSession, path: string | null) {
  if (!path) return undefined;
  const { url } = getConfig();
  const response = await fetch(`${url}/storage/v1/object/sign/${BUCKET}/${encodeStoragePath(path)}`, {
    method: "POST",
    headers: headers(session, { "content-type": "application/json" }),
    body: JSON.stringify({ expiresIn: 3600 }),
  });
  const payload = await readResponse<{ signedURL?: string; signedUrl?: string }>(response);
  const signed = payload.signedURL || payload.signedUrl;
  if (!signed) throw new Error("Não foi possível abrir a fotografia protegida.");
  return signed.startsWith("http") ? signed : `${url}/storage/v1${signed}`;
}

export async function listRooms(session: AuthSession): Promise<Room[]> {
  const { url } = getConfig();
  const response = await fetch(
    `${url}/rest/v1/rooms?select=id,name&is_active=eq.true&order=name.asc`,
    { headers: headers(session) },
  );
  return readResponse<Room[]>(response);
}

export async function listChildren(session: AuthSession, roomId: string): Promise<ChildRecord[]> {
  const { url } = getConfig();
  const fields = "id,child_number,room_id,name,guardian_name,guardian_phone,photo_path,delivery_photo_path,status,created_by,created_at,delivered_by,delivered_at";
  const response = await fetch(
    `${url}/rest/v1/children?select=${fields}&room_id=eq.${encodeURIComponent(roomId)}&order=created_at.desc`,
    { headers: headers(session) },
  );
  const rows = await readResponse<ChildRecord[]>(response);
  return Promise.all(rows.map(async (child) => ({
    ...child,
    photo_url: await signedPhotoUrl(session, child.photo_path),
    delivery_photo_url: await signedPhotoUrl(session, child.delivery_photo_path),
  })));
}

export async function getChild(session: AuthSession, childId: string): Promise<ChildRecord> {
  const { url } = getConfig();
  const fields = "id,child_number,room_id,name,guardian_name,guardian_phone,photo_path,delivery_photo_path,status,created_by,created_at,delivered_by,delivered_at";
  const response = await fetch(
    `${url}/rest/v1/children?select=${fields}&id=eq.${encodeURIComponent(childId)}&limit=1`,
    { headers: headers(session) },
  );
  const rows = await readResponse<ChildRecord[]>(response);
  if (!rows.length) throw new Error("Registro não encontrado ou sem permissão de acesso.");
  const child = rows[0];
  return {
    ...child,
    photo_url: await signedPhotoUrl(session, child.photo_path),
    delivery_photo_url: await signedPhotoUrl(session, child.delivery_photo_path),
  };
}

export async function createChild(
  session: AuthSession,
  input: { room_id: string; name: string; guardian_name: string; guardian_phone: string },
  photo: Blob,
  mimeType: string,
): Promise<ChildRecord> {
  const { url } = getConfig();
  const id = globalThis.crypto?.randomUUID?.();
  if (!id) throw new Error("Este navegador não oferece geração segura de identificadores. Atualize o navegador para continuar.");

  const extension = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const photoPath = `${input.room_id}/${id}/crianca.${extension}`;
  await uploadPhoto(session, photoPath, photo, mimeType);

  try {
    const response = await fetch(`${url}/rest/v1/children?select=*`, {
      method: "POST",
      headers: headers(session, {
        "content-type": "application/json",
        prefer: "return=representation",
      }),
      body: JSON.stringify({
        id,
        ...input,
        photo_path: photoPath,
      }),
    });
    const rows = await readResponse<ChildRecord[]>(response);
    if (!rows.length) throw new Error("O cadastro não retornou confirmação do servidor.");
    return {
      ...rows[0],
      photo_url: await signedPhotoUrl(session, rows[0].photo_path),
    };
  } catch (error) {
    await removePhoto(session, photoPath);
    throw error;
  }
}

export async function deliverChild(
  session: AuthSession,
  child: ChildRecord,
  deliveryPhoto?: { file: Blob; mimeType: string },
) {
  const { url } = getConfig();
  let deliveryPath: string | null = null;

  if (deliveryPhoto) {
    const extension = deliveryPhoto.mimeType.includes("png") ? "png" :
      deliveryPhoto.mimeType.includes("webp") ? "webp" : "jpg";
    deliveryPath = `${child.room_id}/${child.id}/retirada.${extension}`;
    await uploadPhoto(session, deliveryPath, deliveryPhoto.file, deliveryPhoto.mimeType);
  }

  try {
    const response = await fetch(`${url}/rest/v1/children?id=eq.${encodeURIComponent(child.id)}`, {
      method: "PATCH",
      headers: headers(session, {
        "content-type": "application/json",
        prefer: "return=representation",
      }),
      body: JSON.stringify({
        status: "delivered",
        ...(deliveryPath ? { delivery_photo_path: deliveryPath } : {}),
      }),
    });
    await readResponse(response);
  } catch (error) {
    if (deliveryPath) await removePhoto(session, deliveryPath);
    throw error;
  }
}

export async function listCollaborators(session: AuthSession): Promise<CollaboratorProfile[]> {
  const { url } = getConfig();
  const response = await fetch(
    `${url}/rest/v1/profiles?select=id,username,full_name,contact_phone,role,status,created_at&role=eq.collaborator&order=created_at.desc`,
    { headers: headers(session) },
  );
  return readResponse<CollaboratorProfile[]>(response);
}

export async function listAuditEvents(session: AuthSession): Promise<AuditEvent[]> {
  const { url } = getConfig();
  const response = await fetch(
    `${url}/rest/v1/audit_events?select=id,child_id,room_id,actor_id,action,details,created_at&order=created_at.desc&limit=100`,
    { headers: headers(session) },
  );
  return readResponse<AuditEvent[]>(response);
}

export async function setCollaboratorStatus(
  session: AuthSession,
  collaboratorId: string,
  status: "active" | "blocked",
) {
  const { url } = getConfig();
  const response = await fetch(
    `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(collaboratorId)}`,
    {
      method: "PATCH",
      headers: headers(session, {
        "content-type": "application/json",
        prefer: "return=minimal",
      }),
      body: JSON.stringify({
        status,
        approved_at: status === "active" ? new Date().toISOString() : null,
        approved_by: status === "active" ? session.user.id : null,
      }),
    },
  );
  await readResponse(response);
}

export async function setCollaboratorRooms(
  session: AuthSession,
  collaboratorId: string,
  roomIds: string[],
) {
  const { url } = getConfig();
  const removeResponse = await fetch(
    `${url}/rest/v1/room_members?user_id=eq.${encodeURIComponent(collaboratorId)}`,
    { method: "DELETE", headers: headers(session) },
  );
  await readResponse(removeResponse);

  if (!roomIds.length) return;
  const insertResponse = await fetch(`${url}/rest/v1/room_members`, {
    method: "POST",
    headers: headers(session, { "content-type": "application/json", prefer: "return=minimal" }),
    body: JSON.stringify(roomIds.map((room_id) => ({
      room_id,
      user_id: collaboratorId,
      assigned_by: session.user.id,
    }))),
  });
  await readResponse(insertResponse);
}

export async function listProfiles(session: AuthSession): Promise<CollaboratorProfile[]> {
  const { url } = getConfig();
  const response = await fetch(
    `${url}/rest/v1/profiles?select=id,username,full_name,contact_phone,role,status,created_at&order=created_at.desc`,
    { headers: headers(session) },
  );
  return readResponse<CollaboratorProfile[]>(response);
}

export async function listCollaboratorRoomIds(
  session: AuthSession,
  collaboratorId: string,
): Promise<string[]> {
  const { url } = getConfig();
  const response = await fetch(
    `${url}/rest/v1/room_members?select=room_id&user_id=eq.${encodeURIComponent(collaboratorId)}`,
    { headers: headers(session) },
  );
  const rows = await readResponse<{ room_id: string }[]>(response);
  return rows.map((row) => row.room_id);
}
