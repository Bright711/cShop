import { api, setAccessToken } from "./api";
import type { ApiUser } from "@/types/ecommerce";

type AuthResponse = { access: string; user: ApiUser };

export async function login(email: string, password: string) {
  const result = await api.post<AuthResponse>("/auth/login/", { email, password });
  setAccessToken(result.access);
  return result.user;
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
  phone_number?: string;
}) {
  const result = await api.post<AuthResponse>("/auth/register/", input);
  setAccessToken(result.access);
  return result.user;
}

export async function getProfile() {
  return api.get<ApiUser>("/auth/profile/");
}

export async function logout() {
  try {
    await api.post<void>("/auth/logout/");
  } finally {
    setAccessToken(null);
  }
}
