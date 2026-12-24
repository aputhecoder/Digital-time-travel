"use client";

import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { AlertTriangle, Maximize2, Minimize2, Box } from "lucide-react";
import { useExplorerStore } from "@/store/useExplorerStore";
import type { Landmark } from "@/types/research";

function BengalMonumentModel({
  landmark,
  selectedPart,
  onSelectPart,
}: {
  landmark: Landmark;
  selectedPart: string;
  onSelectPart: (part: string) => void;
}) {
  return (
    <group position={[0, -0.8, 0]}>
      {/* Terracotta Plinth */}
      <mesh position={[0, 0.2, 0]} onClick={() => onSelectPart("plinth")}>
        <boxGeometry args={[4.4, 0.4, 3.2]} />
        <meshStandardMaterial color="#9C7A3C" roughness={0.8} />
      </mesh>

      {/* Main Hall */}
      <mesh position={[0, 1.1, 0]} onClick={() => onSelectPart("hall")}>
        <boxGeometry args={[3.4, 1.4, 2.2]} />
        <meshStandardMaterial color="#E6DDCB" roughness={0.7} />
      </mesh>

      {/* Terracotta Archway Columns */}
      {[-1.2, -0.4, 0.4, 1.2].map((x, idx) => (
        <mesh key={idx} position={[x, 1.1, 1.15]}>
          <cylinderGeometry args={[0.1, 0.12, 1.4, 16]} />
          <meshStandardMaterial color="#A44A3F" roughness={0.6} />
        </mesh>
      ))}

      {/* Curved Bengal Chala / Dome Roof */}
      <mesh position={[0, 2.15, 0]} onClick={() => onSelectPart("roof")}>
        <coneGeometry args={[1.6, 1.0, 4]} />
        <meshStandardMaterial color="#A44A3F" roughness={0.65} />
      </mesh>

      {/* Interactive Annotations */}
      <Html position={[0, 2.9, 0]} center>
        <button
          type="button"
          onClick={() => onSelectPart("roof")}
          className={`whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-medium shadow ${
            selectedPart === "roof"
              ? "border-[#FAF7F0] bg-[#A44A3F] text-[#FAF7F0]"
              : "border-[#9C7A3C] bg-[#FAF7F0] text-[#1E1D1A]"
          }`}
        >
          Crown & Roofline
        </button>
      </Html>

      <Html position={[1.7, 1.1, 1.2]} center>
        <button
          type="button"
          onClick={() => onSelectPart("hall")}
          className={`whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-medium shadow ${
            selectedPart === "hall"
              ? "border-[#FAF7F0] bg-[#A44A3F] text-[#FAF7F0]"
              : "border-[#9C7A3C] bg-[#FAF7F0] text-[#1E1D1A]"
          }`}
        >
          {landmark.architecture_style || "Colonnade"}
        </button>
      </Html>
    </group>
  );
}

export function VirtualReconstruction3D() {
  const { researchData, selectedLandmark, setSelectedLandmark, language } =
    useExplorerStore();
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedPart, setSelectedPart] = useState("hall");

  if (!researchData) return null;
  const eligible = researchData.landmarks.filter((lm) => lm.supports_3d);

  if (eligible.length === 0) {
    return (
      <div className="rounded border border-[#D8CEBA] bg-[#F2ECE0] p-6 text-center text-sm text-[#575249]">
        {language === "bn"
          ? "এই স্থানের জন্য পর্যাপ্ত স্থাপত্যিক তথ্য না থাকায় ত্রিমাত্রিক মডেল প্রদর্শিত হচ্ছে না।"
          : "Virtual 3D reconstruction is hidden because retrieved sources do not contain sufficient architectural references for a meaningful representation."}
      </div>
    );
  }

  const activeLandmark =
    selectedLandmark && selectedLandmark.supports_3d
      ? selectedLandmark
      : eligible[0];

  const annotationNotes: Record<string, string> = {
    plinth:
      "Elevated masonry plinth typical of Bengal riverine heritage architecture to protect against monsoon flooding.",
    hall: `${activeLandmark.name}: ${activeLandmark.description}`,
    roof: "Conceptual Bengal Chala / colonial-era crowning roofline representing regional architectural synthesis.",
  };

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-[#FAF7F0] p-4"
          : "space-y-3"
      }
    >
      {/* Clear Conceptual Disclaimer */}
      <div className="flex items-start gap-2 rounded border border-[#9C7A3C] bg-[#F2ECE0] p-2.5 text-xs text-[#1E1D1A]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A44A3F]" />
        <span>
          <strong>Conceptual Architectural Representation:</strong> Generated from
          documented heritage metadata ({activeLandmark.name}). This is an
          educational spatial concept, not a laser-scanned historical record.
        </span>
      </div>

      {/* Landmark Selector if multiple */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Box className="h-4 w-4 text-[#2F4F3E]" />
          {eligible.slice(0, 4).map((lm, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedLandmark(lm)}
              className={`rounded border px-2.5 py-1 text-xs ${
                activeLandmark.name === lm.name
                  ? "border-[#1E1D1A] bg-[#1E1D1A] text-[#FAF7F0]"
                  : "border-[#D8CEBA] bg-[#FAF7F0] text-[#575249]"
              }`}
            >
              {lm.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setFullscreen((f) => !f)}
          className="inline-flex items-center gap-1 rounded border border-[#D8CEBA] bg-[#F2ECE0] px-2.5 py-1 text-xs text-[#1E1D1A]"
        >
          {fullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" /> Exit
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" /> Fullscreen
            </>
          )}
        </button>
      </div>

      {/* Three.js Canvas */}
      <div
        className={`w-full overflow-hidden rounded-md border border-[#D8CEBA] bg-[#E6DDCB] ${
          fullscreen ? "flex-1" : "h-72"
        }`}
      >
        <Canvas camera={{ position: [4.5, 3.2, 5.2], fov: 45 }}>
          <ambientLight intensity={0.75} />
          <directionalLight position={[5, 8, 5]} intensity={1.1} />
          <BengalMonumentModel
            landmark={activeLandmark}
            selectedPart={selectedPart}
            onSelectPart={setSelectedPart}
          />
          <OrbitControls enablePan enableZoom enableRotate />
        </Canvas>
      </div>

      <div className="rounded border border-[#D8CEBA] bg-[#FAF7F0] p-3 text-xs text-[#575249]">
        <strong className="text-[#1E1D1A]">Annotation: </strong>
        {annotationNotes[selectedPart] || activeLandmark.description}
      </div>
    </div>
  );
}
