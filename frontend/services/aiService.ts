import { UserProfile, ChatMessage, Source, StudySession } from "../types";
import { apiFetch } from "./apiClient";

/**
 * Calls the backend AI Tutor endpoint (Gemini key stays on the server).
 */
export const getAiTutorResponse = async (
  userMessage: string,
  history: ChatMessage[],
  userProfile?: UserProfile
): Promise<{ text: string; sources: Source[]; reasoning_details?: any }> => {
  const response = await apiFetch("/api/ai/tutor", {
    method: "POST",
    body: JSON.stringify({ userMessage, history, userProfile }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || `AI Tutor error ${response.status}`);
  }
  return data;
};

/**
 * Simplifies a set of study notes via the backend.
 */
export const simplifyNotes = async (notes: string): Promise<string> => {
  try {
    const response = await apiFetch("/api/ai/simplify-notes", {
      method: "POST",
      body: JSON.stringify({ notes }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `Simplify notes error ${response.status}`);
    }
    return (data.text || "").trim() || notes;
  } catch (error) {
    console.error("Simplify Notes Failure:", error);
    return notes;
  }
};

/**
 * Generates a quiz from notes via the backend.
 */
export const generateQuizFromNotes = async (notes: string) => {
  try {
    const response = await apiFetch("/api/ai/quiz", {
      method: "POST",
      body: JSON.stringify({ notes }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `Generate quiz error ${response.status}`);
    }
    return data.questions || [];
  } catch (error) {
    console.error("Generate Quiz Failure:", error);
    return [];
  }
};

/**
 * Generates an AI optimized study plan via the backend.
 */
export const generateAiStudyPlan = async (
  subjects: string,
  availability: string,
  preferences?: string,
  userProfile?: UserProfile
): Promise<StudySession[]> => {
  const response = await apiFetch("/api/ai/study-plan", {
    method: "POST",
    body: JSON.stringify({ subjects, availability, preferences, userProfile }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || `Study plan error ${response.status}`);
  }
  return data.plan;
};
