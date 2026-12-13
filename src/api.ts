const API_URL = "https://inai-col3.fishrungames.com/api";

export type Specialization = "vocals" | "guitar" | "bass" | "drums" | "keys" | "other";

export interface Profile {
  first_name: string;
  specialization: Specialization;
  specialization_display: string;
  bio: string;
  fee: string; // decimal приходит строкой, например "346.40"
}

export interface User {
  id: number;
  username: string;
  profile: Profile;
}

export interface SpecializationItem {
  value: string;
  label: string;
}

let accessToken: string | null = null;

function formatError(data: unknown, status: number): string {
  if (!data || typeof data !== "object") return `Ошибка ${status}`;
  const d = data as Record<string, unknown>;
  if (typeof d.detail === "string") return d.detail;
  return (
    Object.entries(d)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : String(v)}`)
      .join("\n") || `Ошибка ${status}`
  );
}

async function request(path: string, init: RequestInit = {}, auth = false): Promise<any> {
  const headers = new Headers(init.headers);
  if (auth && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await fetch(API_URL + path, {
    ...init,
    headers,
    credentials: "include", // чтобы браузер отправлял refresh-cookie
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(formatError(data, res.status)) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return data;
}

function json(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

/** Запрос с access-токеном: при 401 один раз обновляет токен и повторяет. */
async function authRequest(path: string, init: RequestInit = {}): Promise<any> {
  if (!accessToken && !(await refreshAccess())) throw new Error("Требуется вход");
  try {
    return await request(path, init, true);
  } catch (e) {
    if ((e as { status?: number }).status === 401 && (await refreshAccess())) {
      return request(path, init, true);
    }
    throw e;
  }
}

// ---------- авторизация ----------
export async function register(username: string, password: string): Promise<User> {
  const data = await request("/register/", json("POST", { username, password }));
  accessToken = data.access;
  return data.user;
}

export async function login(username: string, password: string): Promise<User> {
  const data = await request("/login/", json("POST", { username, password }));
  accessToken = data.access;
  return data.user;
}

/** Берёт новый access по refresh-cookie. false: сессии нет или она истекла. */
export async function refreshAccess(): Promise<boolean> {
  try {
    const data = await request("/token/refresh/", { method: "POST" });
    accessToken = data.access;
    return true;
  } catch {
    accessToken = null;
    return false;
  }
}

export async function logout(): Promise<void> {
  try {
    await authRequest("/logout/", { method: "POST" });
  } catch {
    // если сервер недоступен, всё равно выходим локально
  } finally {
    accessToken = null;
  }
}

// ---------- профиль ----------
export const getProfile = (): Promise<User> => authRequest("/profile/");

export const updateProfile = (
  changes: Partial<Omit<Profile, "specialization_display">>
): Promise<User> => authRequest("/profile/", json("PATCH", changes));

export const getSpecializations = (): Promise<SpecializationItem[]> =>
  authRequest("/specializations/");