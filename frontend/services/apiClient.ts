import { auth } from "../firebase";
import {
  clearE2EESession,
  decryptResponsePayload,
  encryptRequestPayload,
  getOrCreateE2EESession,
} from "./e2ee";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Authentication required");
  }

  const token = await user.getIdToken();
  const method = (init.method || "GET").toUpperCase();
  const isFormData = init.body instanceof FormData;
  const requiresE2EE = !isFormData && (path === "/api/profile" || path.startsWith("/api/ai/"));

  if (!requiresE2EE) {
    const headers = new Headers(init.headers || {});
    headers.set("Authorization", `Bearer ${token}`);
    if (!isFormData && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  }

  const executeEncrypted = async (): Promise<Response> => {
    const session = await getOrCreateE2EESession(API_BASE_URL, user.uid, token);
    const headers = new Headers(init.headers || {});
    headers.set("Authorization", `Bearer ${token}`);
    headers.set("X-E2EE-Session", session.sessionId);
    headers.set("Content-Type", "application/json");

    let encryptedBody: string | undefined;
    if (typeof init.body === "string" && init.body.length > 0) {
      encryptedBody = await encryptRequestPayload(session, init.body, method, path);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      method,
      headers,
      body: encryptedBody,
    });

    if (response.status === 428) {
      return response;
    }

    if (response.headers.get("X-E2EE-Encrypted") === "1") {
      const envelope = await response.json();
      const decryptedJson = await decryptResponsePayload(session, envelope, method, path);
      return new Response(decryptedJson, {
        status: response.status,
        statusText: response.statusText,
        headers: { "Content-Type": "application/json" },
      });
    }

    return response;
  };

  let res = await executeEncrypted();
  if (res.status === 428) {
    clearE2EESession();
    res = await executeEncrypted();
  }
  return res;
}
