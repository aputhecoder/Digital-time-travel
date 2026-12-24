"use client";

import { ExternalLink, CheckCircle2, AlertCircle, Info, Calendar } from "lucide-react";
import { t } from "@/lib/i18n";
import { useExplorerStore } from "@/store/useExplorerStore";
import type { ClaimItem } from "@/types/research";

function StatusBadge({ status }: { status: ClaimItem["status"] }) {
  if (status === "verified" || status === "corroborated") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[#2F4F3E]/10 px-2 py-0.5 text-[11px] font-medium text-[#2F4F3E]">
        <CheckCircle2 className="h-3 w-3" /> Verified
      </span>
    );
  }
  if (status === "insufficient") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[#A44A3F]/10 px-2 py-0.5 text-[11px] font-medium text-[#A44A3F]">
        <AlertCircle className="h-3 w-3" /> Limited Evidence
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-[#9C7A3C]/15 px-2 py-0.5 text-[11px] font-medium text-[#9C7A3C]">
      <Info className="h-3 w-3" /> Documented Source
    </span>
  );
}

export function HistoricalInfoPanel() {
  const { researchData, language, exhibitionMode, setSelectedYear } = useExplorerStore();
  const text = t(language);

  if (!researchData) return null;

  const {
    location,
    summary,
    documented_period_note,
    historical_bengal_context,
    sections,
    events,
    evidence_status,
  } = researchData;

  const sectionKeys = Object.keys(text.sections) as Array<keyof typeof text.sections>;

  return (
    <div className={`space-y-6 ${exhibitionMode ? "text-base" : "text-sm"}`}>
      {/* Location Header */}
      <div className="border-b border-[#D8CEBA] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1E1D1A] sm:text-3xl">
              {language === "bn" && location.bengali_name
                ? location.bengali_name
                : location.canonical_name}
            </h2>
            <p className="mt-0.5 text-xs text-[#575249]">
              {location.administrative_region}
              {location.modern_country ? ` · ${location.modern_country}` : ""} ·{" "}
              <span className="font-mono">
                {location.latitude.toFixed(4)}°N, {location.longitude.toFixed(4)}°E
              </span>
            </p>
          </div>
          <span
            className={`rounded px-2.5 py-1 text-xs font-medium ${
              evidence_status === "verified"
                ? "bg-[#2F4F3E] text-[#FAF7F0]"
                : "bg-[#9C7A3C] text-[#FAF7F0]"
            }`}
          >
            {evidence_status === "verified"
              ? language === "bn"
                ? "যাচাইকৃত তথ্যসূত্র"
                : "Corroborated Evidence"
              : language === "bn"
              ? "আংশিক তথ্যসূত্র"
              : "Documented Evidence"}
          </span>
        </div>

        {location.alternative_names.length > 0 && (
          <p className="mt-2 text-xs text-[#575249]">
            <span className="font-medium text-[#1E1D1A]">
              {language === "bn" ? "ঐতিহাসিক ও বিকল্প নাম:" : "Historical / Alternative Names:"}
            </span>{" "}
            {location.alternative_names.slice(0, 6).join(", ")}
          </p>
        )}

        {documented_period_note && (
          <div className="mt-3 rounded border border-[#D8CEBA] bg-[#F2ECE0] px-3 py-2 text-xs text-[#575249]">
            {documented_period_note}
          </div>
        )}
      </div>

      {/* Historical Overview */}
      <div>
        <h3 className="font-serif text-lg font-semibold text-[#1E1D1A]">
          {language === "bn" ? "ঐতিহাসিক সারসংক্ষেপ" : "Historical Overview"}
        </h3>
        <p className="mt-2 leading-relaxed text-[#1E1D1A]">{summary}</p>
      </div>

      {/* Historical Bengal Territorial Context */}
      <div className="rounded border border-[#D8CEBA] bg-[#F2ECE0]/70 p-3.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#9C7A3C]">
          {language === "bn"
            ? historical_bengal_context.era_label_bn
            : historical_bengal_context.era_label_en}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#575249]">
          {language === "bn"
            ? historical_bengal_context.territorial_note_bn
            : historical_bengal_context.territorial_note_en}
        </p>
      </div>

      {/* Discovered Timeline Events */}
      {events.length > 0 && (
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#1E1D1A]">
            {language === "bn" ? "গুরুত্বপূর্ণ ঐতিহাসিক ঘটনা" : "Documented Historical Events"}
          </h3>
          <div className="mt-2.5 space-y-2.5">
            {events.slice(0, 8).map((ev, idx) => (
              <div
                key={`${ev.year}-${idx}`}
                className={`rounded border p-3 transition ${
                  ev.in_selected_period
                    ? "border-[#A44A3F] bg-[#FAF7F0]"
                    : "border-[#D8CEBA] bg-[#F2ECE0]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedYear(ev.year)}
                    className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#A44A3F] hover:underline"
                  >
                    <Calendar className="h-3 w-3" />
                    {ev.date_label}
                  </button>
                  {ev.source_urls[0] && (
                    <a
                      href={ev.source_urls[0]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#575249] hover:text-[#1E1D1A]"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#1E1D1A]">
                  {ev.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Thematic Museum Sections */}
      <div className="space-y-4">
        {sectionKeys.map((secKey) => {
          const claims = sections[secKey];
          if (!claims || claims.length === 0) return null;
          return (
            <div key={secKey} className="border-t border-[#E6DDCB] pt-3.5">
              <h4 className="font-serif text-base font-semibold text-[#1E1D1A]">
                {text.sections[secKey]}
              </h4>
              <div className="mt-2 space-y-2.5">
                {claims.map((claim, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={claim.status} />
                      <div className="flex flex-wrap gap-2">
                        {claim.source_urls.map((url, uIdx) => (
                          <a
                            key={uIdx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#9C7A3C] underline underline-offset-2 hover:text-[#A44A3F]"
                          >
                            [{uIdx + 1}] Source <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                    <p className="leading-relaxed text-[#1E1D1A]">{claim.text}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
