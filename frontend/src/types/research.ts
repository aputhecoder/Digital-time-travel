import { z } from "zod";

export const HistoricalContextSchema = z.object({
  era_key: z.string(),
  era_label_en: z.string(),
  era_label_bn: z.string(),
  territorial_note_en: z.string(),
  territorial_note_bn: z.string(),
});

export const LocationSchema = z.object({
  id: z.number().optional(),
  query_normalized: z.string(),
  canonical_name: z.string(),
  bengali_name: z.string().default(""),
  alternative_names: z.array(z.string()).default([]),
  latitude: z.number(),
  longitude: z.number(),
  bounding_box: z.array(z.number()).default([]),
  administrative_region: z.string().default(""),
  modern_country: z.string().default(""),
  wikidata_id: z.string().default(""),
  wikipedia_title_en: z.string().default(""),
  wikipedia_title_bn: z.string().default(""),
  source_urls: z.array(z.string()).default([]),
});

export const ClaimSchema = z.object({
  text: z.string(),
  status: z.enum(["verified", "corroborated", "approximate", "single_source", "insufficient"]),
  source_urls: z.array(z.string()).default([]),
});

export const TimelineEventSchema = z.object({
  year: z.number(),
  date_label: z.string(),
  title: z.string(),
  summary: z.string(),
  in_selected_period: z.boolean().default(false),
  category: z.string().default("history"),
  source_urls: z.array(z.string()).default([]),
});

export const LandmarkSchema = z.object({
  name: z.string(),
  bengali_name: z.string().default(""),
  latitude: z.number(),
  longitude: z.number(),
  era: z.string().default(""),
  description: z.string().default(""),
  architecture_style: z.string().default(""),
  supports_3d: z.boolean().default(false),
  source_urls: z.array(z.string()).default([]),
});

export const PhotographSchema = z.object({
  id: z.string(),
  title: z.string(),
  image_url: z.string(),
  thumb_url: z.string(),
  capture_year: z.number().nullable(),
  period_label: z.string().default(""),
  photographer_or_archive: z.string().default(""),
  license_name: z.string().default(""),
  license_url: z.string().default(""),
  source_url: z.string(),
  is_historical: z.boolean(),
  pair_group_id: z.string().default(""),
});

export const SourceSchema = z.object({
  title: z.string(),
  url: z.string(),
  domain: z.string(),
  source_category: z.string(),
  publication_date: z.string().default(""),
  retrieved_at: z.string(),
  excerpt: z.string().default(""),
});

export const ResearchResponseSchema = z.object({
  location: LocationSchema,
  selected_year: z.number(),
  period_start: z.number(),
  period_end: z.number(),
  era_key: z.string(),
  historical_period: z.string(),
  historical_bengal_context: HistoricalContextSchema,
  language: z.enum(["en", "bn"]),
  evidence_status: z.enum(["verified", "approximate", "insufficient"]),
  documented_period_note: z.string().default(""),
  summary: z.string(),
  sections: z.record(z.string(), z.array(ClaimSchema)).default({}),
  events: z.array(TimelineEventSchema).default([]),
  landmarks: z.array(LandmarkSchema).default([]),
  photographs: z.array(PhotographSchema).default([]),
  photo_comparison: z.object({
    can_compare_directly: z.boolean(),
    historical_photo_id: z.string().nullable(),
    contemporary_photo_id: z.string().nullable(),
    limitation_note: z.string().default(""),
  }),
  sources: z.array(SourceSchema).default([]),
  research_timestamp: z.string(),
});

export type ResearchResponse = z.infer<typeof ResearchResponseSchema>;
export type Landmark = z.infer<typeof LandmarkSchema>;
export type Photograph = z.infer<typeof PhotographSchema>;
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;
export type SourceItem = z.infer<typeof SourceSchema>;
export type ClaimItem = z.infer<typeof ClaimSchema>;

export interface LocationSuggestion {
  name: string;
  display_name: string;
  latitude: number;
  longitude: number;
  region: string;
  type: string;
}

export interface TranscriptSegment {
  index: number;
  text: string;
  start_ratio: number;
  end_ratio: number;
}

export interface NarrationResponse {
  audio_url: string | null;
  script: string;
  transcript: TranscriptSegment[];
  language: "en" | "bn";
  duration_estimate_seconds: number;
  fallback_speech_synthesis: boolean;
}
