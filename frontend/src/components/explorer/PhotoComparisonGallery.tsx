"use client";

import { useState } from "react";
import { ExternalLink, Maximize2, X, SlidersHorizontal, Info } from "lucide-react";
import { useExplorerStore } from "@/store/useExplorerStore";
import type { Photograph } from "@/types/research";

export function PhotoComparisonGallery() {
  const { researchData, language } = useExplorerStore();
  const [sliderPos, setSliderPos] = useState(50);
  const [lightboxPhoto, setLightboxPhoto] = useState<Photograph | null>(null);

  if (!researchData) return null;
  const { photographs, photo_comparison } = researchData;

  if (photographs.length === 0) {
    return (
      <div className="rounded border border-[#D8CEBA] bg-[#F2ECE0] p-6 text-center text-sm text-[#575249]">
        {language === "bn"
          ? "এই স্থানের জন্য কোনো উন্মুক্ত লাইসেন্সযুক্ত ঐতিহাসিক আলোকচিত্র পাওয়া যায়নি।"
          : "No openly licensed historical photographs were found in retrieved archives for this location."}
      </div>
    );
  }

  const histPhoto = photographs.find(
    (p) => p.id === photo_comparison.historical_photo_id
  );
  const contempPhoto = photographs.find(
    (p) => p.id === photo_comparison.contemporary_photo_id
  );

  return (
    <div className="space-y-6">
      {/* Before & After Comparison Slider (only when both represent the location) */}
      {photo_comparison.can_compare_directly && histPhoto && contempPhoto ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-serif text-lg font-semibold text-[#1E1D1A]">
              <SlidersHorizontal className="h-4 w-4 text-[#A44A3F]" />
              {language === "bn"
                ? "ঐতিহাসিক বনাম সমসাময়িক তুলনা"
                : "Then & Now Comparison"}
            </h3>
            <span className="text-xs text-[#575249]">
              {histPhoto.period_label} ↔ {contempPhoto.period_label}
            </span>
          </div>

          <div className="relative h-64 w-full overflow-hidden rounded-md border border-[#D8CEBA] bg-[#1E1D1A] select-none sm:h-80">
            {/* Contemporary (Right / Base) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={contempPhoto.thumb_url || contempPhoto.image_url}
              alt={contempPhoto.title}
              className="absolute inset-0 h-full w-full object-cover"
            />

            {/* Historical (Left / Clipped) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={histPhoto.thumb_url || histPhoto.image_url}
                alt={histPhoto.title}
                className="h-full w-full object-cover sepia-[.25]"
              />
            </div>

            {/* Divider Line */}
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#FAF7F0] shadow"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#1E1D1A] bg-[#FAF7F0] px-1.5 py-1 text-[10px] font-bold text-[#1E1D1A] shadow">
                ↔
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              aria-label="Comparison slider"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />

            <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-[#1E1D1A]/80 px-2 py-0.5 text-[11px] text-[#FAF7F0]">
              {histPhoto.period_label}
            </span>
            <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-[#1E1D1A]/80 px-2 py-0.5 text-[11px] text-[#FAF7F0]">
              {contempPhoto.period_label}
            </span>
          </div>
        </div>
      ) : (
        photo_comparison.limitation_note && (
          <div className="flex items-start gap-2 rounded border border-[#D8CEBA] bg-[#F2ECE0] p-3 text-xs text-[#575249]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9C7A3C]" />
            <span>{photo_comparison.limitation_note}</span>
          </div>
        )
      )}

      {/* Individual Attributed Photographs Grid */}
      <div>
        <h3 className="font-serif text-lg font-semibold text-[#1E1D1A]">
          {language === "bn" ? "সংগৃহীত আলোকচিত্র" : "Archival & Contemporary Photographs"}
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {photographs.map((photo) => (
            <figure
              key={photo.id}
              className="overflow-hidden rounded-md border border-[#D8CEBA] bg-[#FAF7F0]"
            >
              <div className="relative h-44 w-full bg-[#E6DDCB]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.thumb_url || photo.image_url}
                  alt={photo.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  aria-label="Open full-screen photo"
                  className="absolute right-2 top-2 rounded bg-[#1E1D1A]/75 p-1.5 text-[#FAF7F0] hover:bg-[#1E1D1A]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <span className="absolute bottom-2 left-2 rounded bg-[#1E1D1A]/80 px-2 py-0.5 text-[10px] font-medium text-[#FAF7F0]">
                  {photo.period_label}
                </span>
              </div>
              <figcaption className="space-y-1 p-3 text-xs">
                <div className="line-clamp-2 font-medium text-[#1E1D1A]">
                  {photo.title}
                </div>
                <div className="text-[11px] text-[#575249]">
                  {photo.photographer_or_archive}
                </div>
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="text-[#9C7A3C]">{photo.license_name}</span>
                  <a
                    href={photo.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#A44A3F] hover:underline"
                  >
                    Archive <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1D1A]/90 p-4">
          <div className="relative max-h-[92vh] max-w-4xl overflow-auto rounded-md bg-[#FAF7F0] p-4">
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute right-3 top-3 rounded bg-[#1E1D1A] p-1.5 text-[#FAF7F0]"
              aria-label="Close viewer"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto.image_url}
              alt={lightboxPhoto.title}
              className="max-h-[72vh] w-full object-contain"
            />
            <div className="mt-3 text-xs text-[#575249]">
              <p className="font-serif text-base font-semibold text-[#1E1D1A]">
                {lightboxPhoto.title}
              </p>
              <p className="mt-1">
                Period: {lightboxPhoto.period_label} · Attribution:{" "}
                {lightboxPhoto.photographer_or_archive} · License:{" "}
                {lightboxPhoto.license_name}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
