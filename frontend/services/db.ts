import { UserProfile } from "../types";
import { apiFetch } from "./apiClient";

/**
 * Saves or updates the authenticated user's profile via the backend API.
 */
export const saveUserProfile = async (profile: UserProfile): Promise<void> => {
  try {
    const response = await apiFetch("/api/profile", {
      method: "PUT",
      body: JSON.stringify(profile),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      console.warn("Backend profile save warning:", data.detail || response.status);
    }
  } catch (error) {
    console.error("Error saving profile to backend:", error);
  }
};

/**
 * Fetches the authenticated user's profile from the backend API.
 */
export const getUserProfile = async (_uid: string): Promise<UserProfile | null> => {
  const response = await apiFetch("/api/profile", { method: "GET" });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || `Failed to fetch profile (${response.status})`);
  }
  return data.profile || null;
};

/**
 * Uploads a profile image through the backend API and returns the public URL.
 */
export const uploadProfileImage = async (_uid: string, file: File): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiFetch("/api/profile/avatar", {
    method: "POST",
    body: formData,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || `Image upload failed (${response.status})`);
  }
  return data.publicUrl;
};
