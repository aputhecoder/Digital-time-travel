"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Layers, MapPin } from "lucide-react";
import { useExplorerStore } from "@/store/useExplorerStore";
import type { Landmark } from "@/types/research";

// Approximate historical Bengal extent (1757-1947) for visual distinction from modern borders
const HISTORICAL_BENGAL_GEOJSON = {
  type: "FeatureCollection" as const,
  features: [
    {
      type: "Feature" as const,
      properties: { name: "Historical Undivided Bengal Context (Approximate)" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [85.8, 21.5],
            [85.9, 24.5],
            [87.8, 26.9],
            [89.8, 26.8],
            [92.4, 25.1],
            [92.6, 21.0],
            [90.5, 21.6],
            [88.0, 21.5],
            [85.8, 21.5],
          ],
        ],
      },
    },
  ],
};

export function BengalMap() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const {
    researchData,
    selectedYear,
    language,
    exhibitionMode,
    setSelectedLandmark,
    setActiveTab,
  } = useExplorerStore();

  const [showHistoricalOverlay, setShowHistoricalOverlay] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Initialize MapLibre once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© OpenStreetMap contributors",
          },
        },
        layers: [
          {
            id: "osm-tiles",
            type: "raster",
            source: "osm",
            paint: {
              "raster-saturation": -0.25,
              "raster-contrast": 0.05,
            },
          },
        ],
      },
      center: [88.3639, 23.25], // Centered on Bengal
      zoom: 6.8,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");

    map.on("load", () => {
      map.addSource("historical-bengal", {
        type: "geojson",
        data: HISTORICAL_BENGAL_GEOJSON,
      });
      map.addLayer({
        id: "historical-bengal-fill",
        type: "fill",
        source: "historical-bengal",
        paint: {
          "fill-color": "#9C7A3C",
          "fill-opacity": 0.08,
        },
      });
      map.addLayer({
        id: "historical-bengal-line",
        type: "line",
        source: "historical-bengal",
        paint: {
          "line-color": "#A44A3F",
          "line-width": 2,
          "line-dasharray": [4, 3],
        },
      });
      setMapLoaded(true);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle historical Bengal boundary overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const vis = showHistoricalOverlay && selectedYear < 1947 ? "visible" : "none";
    if (map.getLayer("historical-bengal-fill")) {
      map.setLayoutProperty("historical-bengal-fill", "visibility", vis);
    }
    if (map.getLayer("historical-bengal-line")) {
      map.setLayoutProperty("historical-bengal-line", "visibility", vis);
    }
  }, [showHistoricalOverlay, selectedYear, mapLoaded]);

  // Update map center and markers when researchData changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !researchData) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const { location, landmarks } = researchData;
    map.flyTo({
      center: [location.longitude, location.latitude],
      zoom: 12.2,
      duration: 1200,
    });

    // Primary location marker
    const primaryEl = document.createElement("div");
    primaryEl.className =
      "flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#FAF7F0] bg-[#A44A3F] text-[#FAF7F0] shadow-md";
    primaryEl.innerHTML = `<span style="font-size:12px;font-weight:700;">●</span>`;

    const primaryMarker = new maplibregl.Marker({ element: primaryEl })
      .setLngLat([location.longitude, location.latitude])
      .setPopup(
        new maplibregl.Popup({ offset: 18 }).setHTML(
          `<div style="font-family:serif;color:#1E1D1A;">
            <strong>${location.canonical_name}</strong>
            ${location.bengali_name ? `<div style="font-size:12px;">${location.bengali_name}</div>` : ""}
            <div style="font-size:11px;color:#575249;">${location.administrative_region}</div>
          </div>`
        )
      )
      .addTo(map);
    markersRef.current.push(primaryMarker);

    // Dynamic landmark markers (only those with verified coordinates)
    landmarks.forEach((lm: Landmark) => {
      if (typeof lm.latitude !== "number" || typeof lm.longitude !== "number") return;
      const el = document.createElement("button");
      el.type = "button";
      el.title = lm.name;
      el.className =
        "flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#FAF7F0] bg-[#2F4F3E] text-[10px] text-[#FAF7F0] shadow transition hover:scale-125";
      el.textContent = "★";

      el.addEventListener("click", () => {
        setSelectedLandmark(lm);
        if (lm.supports_3d) {
          setActiveTab("reconstruction");
        }
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([lm.longitude, lm.latitude])
        .setPopup(
          new maplibregl.Popup({ offset: 14 }).setHTML(
            `<div style="max-width:220px;color:#1E1D1A;">
              <strong style="font-family:serif;">${lm.name}</strong>
              ${lm.era ? `<div style="font-size:11px;color:#9C7A3C;">Era: ${lm.era}</div>` : ""}
              <p style="font-size:11px;margin-top:4px;color:#575249;">${lm.description.slice(0, 140)}</p>
            </div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [researchData, setSelectedLandmark, setActiveTab]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-md border border-[#D8CEBA] bg-[#E6DDCB]">
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Map Legend & Boundary Distinction */}
      <div
        className={`absolute bottom-3 left-3 z-10 max-w-xs rounded border border-[#D8CEBA] bg-[#FAF7F0]/95 p-2.5 shadow-sm backdrop-blur ${
          exhibitionMode ? "text-sm" : "text-xs"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 font-medium text-[#1E1D1A]">
            <MapPin className="h-3.5 w-3.5 text-[#A44A3F]" />
            {language === "bn" ? "মানচিত্র নির্দেশিকা" : "Map Legend"}
          </span>
          {selectedYear < 1947 && (
            <button
              type="button"
              onClick={() => setShowHistoricalOverlay((v) => !v)}
              className="flex items-center gap-1 rounded border border-[#D8CEBA] bg-[#F2ECE0] px-2 py-0.5 text-[11px] text-[#1E1D1A] hover:bg-[#E6DDCB]"
            >
              <Layers className="h-3 w-3 text-[#9C7A3C]" />
              {showHistoricalOverlay ? "Hide 1757–1947" : "Show 1757–1947"}
            </button>
          )}
        </div>
        <div className="mt-1.5 space-y-1 text-[11px] text-[#575249]">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#A44A3F]" />
            <span>{language === "bn" ? "নির্বাচিত স্থান" : "Selected Location"}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#2F4F3E]" />
            <span>{language === "bn" ? "আবিষ্কৃত ঐতিহাসিক স্থাপনা" : "Discovered Heritage Landmarks"}</span>
          </div>
          {selectedYear < 1947 && showHistoricalOverlay && (
            <div className="flex items-center gap-2">
              <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-[#A44A3F]" />
              <span>
                {language === "bn"
                  ? "ঐতিহাসিক অবিভক্ত বাংলা (আনুমানিক)"
                  : "Historical Bengal Extent (Pre-1947, Approx.)"}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
