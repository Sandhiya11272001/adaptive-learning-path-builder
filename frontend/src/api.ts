import type { AvailableContentResponse, LearningPathPayload } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body.detail || body.error || JSON.stringify(body);
    } catch {
      detail = response.statusText;
    }
    throw new Error(`Request to ${path} failed (${response.status}): ${detail}`);
  }

  return response.json() as Promise<T>;
}

export function getComponents(): Promise<AvailableContentResponse> {
  return request<AvailableContentResponse>("/components");
}

export function saveLearningPath(
  payload: LearningPathPayload
): Promise<LearningPathPayload> {
  return request<LearningPathPayload>("/learning-paths", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getLearningPath(id: string): Promise<LearningPathPayload> {
  return request<LearningPathPayload>(`/learning-paths/${id}`);
}

export function evaluateLearningPath(
  id: string,
  currentNodeId: string,
  context: Record<string, Record<string, unknown>>
): Promise<{ currentNodeId: string; nextNodeId: string | null }> {
  return request(`/learning-paths/${id}/evaluate`, {
    method: "POST",
    body: JSON.stringify({ currentNodeId, context }),
  });
}
