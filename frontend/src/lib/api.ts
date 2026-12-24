import {
  ResearchResponseSchema,
  type LocationSuggestion,
  type NarrationResponse,
  type ResearchResponse,
} from "@/types/research";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export function getMediaBaseUrl(): string {
  return API_BASE.replace(/\/api\/v1\/?$/, "");
}

export async function fetchLocationSuggestions(
  query: string,
  signal?: AbortSignal
): Promise<LocationSuggestion[]> {
  if (query.trim().length < 2) return [];
  const res = await fetch(
    `${API_BASE}/locations/suggest/?q=${encodeURIComponent(query.trim())}`,
    { signal }
  );
  if (!res.ok) return [];
  const json = await res.json();
  return json.suggestions || [];
}

export async function fetchFeaturedPhotos(signal?: AbortSignal) {
  const res = await fetch(`${API_BASE}/research/featured-photos/`, { signal });
  if (!res.ok) return [];
  const json = await res.json();
  return json.photographs || [];
}

export async function fetchCachedJourneys(signal?: AbortSignal) {
  const res = await fetch(`${API_BASE}/research/cached/`, { signal });
  if (!res.ok) return [];
  const json = await res.json();
  return json.journeys || [];
}

export async function streamResearch(
  params: { query: string; year: number; language: "en" | "bn"; refresh?: boolean },
  onProgress: (stage: string, message: string) => void,
  signal?: AbortSignal
): Promise<ResearchResponse> {
  const url = `${API_BASE}/research/stream/?q=${encodeURIComponent(
    params.query
  )}&year=${params.year}&lang=${params.language}${
    params.refresh ? "&refresh=true" : ""
  }`;

  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) {
    throw new Error("Unable to connect to the historical research engine.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let finalData: ResearchResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const block of events) {
      const dataLine = block
        .split("\n")
        .find((line) => line.startsWith("data: "));
      if (!dataLine) continue;
      const payload = JSON.parse(dataLine.slice(6));
      if (payload.stage === "error") {
        throw new Error(payload.message || "Research failed.");
      }
      if (payload.stage === "complete" && payload.data) {
        finalData = ResearchResponseSchema.parse(payload.data);
      } else if (payload.stage && payload.message) {
        onProgress(payload.stage, payload.message);
      }
    }
  }

  if (!finalData) {
    throw new Error("Research stream ended without a completed payload.");
  }
  return finalData;
}

export async function synthesizeNarration(params: {
  location: string;
  year: number;
  language: "en" | "bn";
}): Promise<NarrationResponse> {
  const res = await fetch(`${API_BASE}/narration/synthesize/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error("Failed to generate audio narration.");
  }
  return res.json();
}

export async function streamGuideQuestion(
  params: {
    question: string;
    location: string;
    year: number;
    language: "en" | "bn";
    audience: "general" | "student";
  },
  onToken: (token: string) => void,
  signal?: AbortSignal
): Promise<{ answer: string; references: { title: string; url: string }[] }> {
  const res = await fetch(`${API_BASE}/guide/ask/?stream=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error("Historical guide is currently unavailable.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let finalResult = { answer: "", references: [] as { title: string; url: string }[] };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";

    for (const block of blocks) {
      const eventLine = block.split("\n").find((l) => l.startsWith("event: "));
      const dataLine = block.split("\n").find((l) => l.startsWith("data: "));
      if (!dataLine) continue;
      const evt = eventLine ? eventLine.slice(7).trim() : "";
      const parsed = JSON.parse(dataLine.slice(6));
      if (evt === "token" && parsed.token) {
        onToken(parsed.token);
      } else if (evt === "done") {
        finalResult = parsed;
      }
    }
  }
  return finalResult;
}
