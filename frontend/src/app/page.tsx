"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Compass, Globe, MonitorPlay } from "lucide-react";
import { LocationSearchBar } from "@/components/LocationSearchBar";
import { fetchFeaturedPhotos } from "@/lib/api";
import { t } from "@/lib/i18n";
import { useExplorerStore } from "@/store/useExplorerStore";

interface FeaturedPhoto {
  title: string;
  image_url: string;
  thumb_url: string;
  capture_year: number | null;
  period_label: string;
  photographer_or_archive: string;
  license_name: string;
  source_url: string;
}

export default function LandingPage() {
  const router = useRouter();
  const { language, setLanguage, setQuery, setExhibitionMode } = useExplorerStore();
  const text = t(language);

  const [displayYear, setDisplayYear] = useState(1757);
  const [photos, setPhotos] = useState<FeaturedPhoto[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  // Animated passage of time (1757 -> 2026)
  useEffect(() => {
    const timer = setInterval(() => {
      setDisplayYear((prev) => (prev >= 2026 ? 1757 : prev + 7));
    }, 120);
    return () => clearInterval(timer);
  }, []);

  // Dynamically fetch authentic historical Bengal photos from Wikimedia Commons
  useEffect(() => {
    const controller = new AbortController();
    fetchFeaturedPhotos(controller.signal)
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setPhotos(list);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (photos.length <= 1) return;
    const rot = setInterval(() => {
      setActivePhotoIdx((i) => (i + 1) % photos.length);
    }, 6000);
    return () => clearInterval(rot);
  }, [photos.length]);

  const startJourney = (locationQuery?: string) => {
    const target = locationQuery?.trim() || "Bardhaman";
    setQuery(target);
    router.push(`/explore?q=${encodeURIComponent(target)}&year=1857&lang=${language}`);
  };

  const activePhoto = photos[activePhotoIdx];

  return (
    <main className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#FAF7F0] text-[#1E1D1A]">
      {/* Subtle archival background imagery from Wikimedia Commons */}
      {activePhoto && (
        <div className="pointer-events-none absolute inset-0 z-0 opacity-20 transition-opacity duration-1000">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePhoto.thumb_url || activePhoto.image_url}
            alt={activePhoto.title}
            className="h-full w-full object-cover sepia-[.45] contrast-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#FAF7F0]/90 via-[#FAF7F0]/75 to-[#FAF7F0]" />
        </div>
      )}

      {/* Top Museum Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between border-b border-[#D8CEBA] px-6 py-5">
        <div>
          <p className="font-serif text-lg font-semibold tracking-wide text-[#1E1D1A]">
            {text.brandTitle}
          </p>
          <p className="text-xs uppercase tracking-widest text-[#575249]">
            {text.brandSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center rounded border border-[#D8CEBA] bg-[#F2ECE0] p-0.5 text-xs font-medium">
            <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-[#9C7A3C]" />
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`rounded px-2.5 py-1 transition ${
                language === "en"
                  ? "bg-[#1E1D1A] text-[#FAF7F0]"
                  : "text-[#575249] hover:text-[#1E1D1A]"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage("bn")}
              className={`rounded px-2.5 py-1 transition ${
                language === "bn"
                  ? "bg-[#1E1D1A] text-[#FAF7F0]"
                  : "text-[#575249] hover:text-[#1E1D1A]"
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setExhibitionMode(true);
              startJourney("Bardhaman");
            }}
            className="hidden items-center gap-1.5 rounded border border-[#9C7A3C] bg-[#F2ECE0] px-3 py-1.5 text-xs font-medium text-[#1E1D1A] transition hover:bg-[#E6DDCB] sm:flex"
          >
            <MonitorPlay className="h-3.5 w-3.5 text-[#A44A3F]" />
            {text.exhibitionMode}
          </button>
        </div>
      </header>

      {/* Center Cinematic Introduction */}
      <section className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="mb-6 inline-flex items-center gap-3 rounded-full border border-[#D8CEBA] bg-[#F2ECE0]/90 px-4 py-1.5 text-xs tracking-widest text-[#575249]"
        >
          <Compass className="h-3.5 w-3.5 text-[#A44A3F]" />
          <span>1757</span>
          <span className="h-px w-8 bg-[#9C7A3C]" />
          <span className="font-mono text-sm font-semibold text-[#A44A3F]">
            {displayYear}
          </span>
          <span className="h-px w-8 bg-[#9C7A3C]" />
          <span>2026</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
          className="font-serif text-4xl font-semibold leading-tight tracking-tight text-[#1E1D1A] sm:text-6xl"
        >
          {text.landingHeading}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-5 max-w-2xl text-base leading-relaxed text-[#575249] sm:text-lg"
        >
          {text.landingSubheading}
        </motion.p>

        {/* Prominent Interactive Location Search */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mt-9 w-full max-w-2xl"
        >
          <LocationSearchBar
            large
            onSelectLocation={(q) => startJourney(q)}
          />
        </motion.div>

        {/* Primary CTA */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-7 flex flex-wrap items-center justify-center gap-4"
        >
          <button
            type="button"
            onClick={() => startJourney("Bardhaman")}
            className="inline-flex items-center gap-2.5 rounded-md bg-[#2F4F3E] px-7 py-3.5 text-sm font-medium tracking-wide text-[#FAF7F0] shadow-sm transition hover:bg-[#243E30]"
          >
            <span>{text.beginJourney}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </motion.div>
      </section>

      {/* Archival Photo Attribution Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 border-t border-[#D8CEBA] px-6 py-4 text-xs text-[#575249] sm:flex-row">
        <div>
          {activePhoto ? (
            <span>
              Archival backdrop:{" "}
              <a
                href={activePhoto.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#9C7A3C] underline-offset-2 hover:text-[#1E1D1A]"
              >
                {activePhoto.title}
              </a>{" "}
              ({activePhoto.period_label} · {activePhoto.license_name})
            </span>
          ) : (
            <span>Evidence-driven historical exploration · 1757 to Present</span>
          )}
        </div>
        <div>Mankar College · Computer Science Department Project Exhibition</div>
      </footer>
    </main>
  );
}
