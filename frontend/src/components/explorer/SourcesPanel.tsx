"use client";

import { ExternalLink, BookMarked } from "lucide-react";
import { useExplorerStore } from "@/store/useExplorerStore";

export function SourcesPanel() {
  const { researchData, language } = useExplorerStore();
  if (!researchData) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b border-[#D8CEBA] pb-2">
        <h3 className="flex items-center gap-2 font-serif text-lg font-semibold text-[#1E1D1A]">
          <BookMarked className="h-4 w-4 text-[#9C7A3C]" />
          {language === "bn" ? "তথ্যসূত্র ও আর্কাইভ" : "Retrieved Sources & Provenance"}
        </h3>
        <span className="text-xs text-[#575249]">
          {researchData.sources.length} sources
        </span>
      </div>

      {researchData.sources.map((src, idx) => (
        <div
          key={idx}
          className="rounded border border-[#D8CEBA] bg-[#F2ECE0]/60 p-3 text-xs"
        >
          <div className="flex items-start justify-between gap-2">
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#A44A3F] hover:underline"
            >
              <span>{src.title}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
            <span className="shrink-0 rounded bg-[#E6DDCB] px-2 py-0.5 text-[10px] uppercase tracking-wide text-[#575249]">
              {src.source_category.replace("_", " ")}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#575249]">
            Domain: {src.domain}
            {src.publication_date ? ` · Date: ${src.publication_date}` : ""} ·
            Retrieved: {new Date(src.retrieved_at).toLocaleString()}
          </div>
          {src.excerpt && (
            <p className="mt-1.5 line-clamp-3 text-[#1E1D1A]/85">{src.excerpt}</p>
          )}
        </div>
      ))}
    </div>
  );
}
