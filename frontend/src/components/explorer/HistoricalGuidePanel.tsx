"use client";

import { useState } from "react";
import { Send, ExternalLink, Sparkles, GraduationCap, BookOpen } from "lucide-react";
import { streamGuideQuestion } from "@/lib/api";
import { useExplorerStore } from "@/store/useExplorerStore";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  references?: { title: string; url: string }[];
}

export function HistoricalGuidePanel() {
  const { researchData, language, currentQuery, selectedYear } = useExplorerStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [audience, setAudience] = useState<"general" | "student">("general");
  const [streaming, setStreaming] = useState(false);

  if (!researchData) return null;

  const locName = researchData.location.canonical_name;
  const sampleQuestions =
    language === "bn"
      ? [
          `ব্রিটিশ শাসনামলে ${locName} কীভাবে বিকশিত হয়েছিল?`,
          "একজন স্কুল শিক্ষার্থীর জন্য এই ইতিহাস সহজভাবে বলুন।",
          "এই সময়ের মানুষের দৈনন্দিন জীবন কেমন ছিল?",
        ]
      : [
          `How did ${locName} develop during British rule?`,
          `Explain ${locName}'s history to a school student.`,
          `What was daily life and culture like in ${researchData.period_start}–${researchData.period_end}?`,
        ];

  const askQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || streaming) return;

    setInput("");
    setMessages((prev) => [
      ...prev,
      { role: "user", content: trimmed },
      { role: "assistant", content: "" },
    ]);
    setStreaming(true);

    try {
      const res = await streamGuideQuestion(
        {
          question: trimmed,
          location: currentQuery || locName,
          year: selectedYear,
          language,
          audience,
        },
        (token) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last && last.role === "assistant") {
              updated[updated.length - 1] = {
                ...last,
                content: last.content + token,
              };
            }
            return updated;
          });
        }
      );

      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: res.answer,
          references: res.references,
        };
        return updated;
      });
    } catch {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content:
            language === "bn"
              ? "দুঃখিত, এই মুহূর্তে ঐতিহাসিক গাইডের সাথে সংযোগ স্থাপন করা যায়নি।"
              : "Unable to reach the historical guide right now.",
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="flex h-full flex-col space-y-4">
      {/* Audience Mode Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#D8CEBA] bg-[#F2ECE0] p-2.5 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-[#1E1D1A]">
          <Sparkles className="h-3.5 w-3.5 text-[#A44A3F]" />
          {language === "bn" ? "উপস্থাপনার ধরন:" : "Explanation Style:"}
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setAudience("general")}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
              audience === "general"
                ? "bg-[#1E1D1A] text-[#FAF7F0]"
                : "bg-[#FAF7F0] text-[#575249]"
            }`}
          >
            <BookOpen className="h-3 w-3" />
            {language === "bn" ? "জাদুঘর গাইড" : "Museum Curator"}
          </button>
          <button
            type="button"
            onClick={() => setAudience("student")}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
              audience === "student"
                ? "bg-[#1E1D1A] text-[#FAF7F0]"
                : "bg-[#FAF7F0] text-[#575249]"
            }`}
          >
            <GraduationCap className="h-3 w-3" />
            {language === "bn" ? "সহজ পাঠ" : "Student Friendly"}
          </button>
        </div>
      </div>

      {/* Suggested Questions */}
      {messages.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs text-[#575249]">
            {language === "bn"
              ? "সংগৃহীত ঐতিহাসিক নথির ওপর ভিত্তি করে যেকোনো প্রশ্ন করুন:"
              : "Ask a question grounded in the retrieved historical sources:"}
          </p>
          <div className="flex flex-wrap gap-2">
            {sampleQuestions.map((sq, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => askQuestion(sq)}
                className="rounded border border-[#D8CEBA] bg-[#F2ECE0] px-3 py-1.5 text-left text-xs text-[#1E1D1A] transition hover:border-[#9C7A3C] hover:bg-[#E6DDCB]"
              >
                {sq}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation History */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`rounded-md p-3 text-sm ${
              msg.role === "user"
                ? "ml-6 bg-[#2F4F3E] text-[#FAF7F0]"
                : "mr-4 border border-[#D8CEBA] bg-[#F2ECE0] text-[#1E1D1A]"
            }`}
          >
            <p className="whitespace-pre-wrap leading-relaxed">
              {msg.content || (streaming ? "..." : "")}
            </p>
            {msg.references && msg.references.length > 0 && (
              <div className="mt-2.5 border-t border-[#D8CEBA] pt-2 text-[11px] text-[#575249]">
                <span className="font-semibold">Sources: </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {msg.references.map((r, rIdx) => (
                    <a
                      key={rIdx}
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#A44A3F] underline"
                    >
                      {r.title.slice(0, 42)} <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(input);
        }}
        className="flex gap-2 border-t border-[#D8CEBA] pt-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            language === "bn"
              ? "এই স্থান বা সময়কাল সম্পর্কে প্রশ্ন লিখুন..."
              : "Ask about this place or historical period..."
          }
          className="flex-1 rounded border border-[#D8CEBA] bg-[#FAF7F0] px-3 py-2 text-sm text-[#1E1D1A] focus:border-[#9C7A3C] focus:outline-none"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded bg-[#A44A3F] px-4 py-2 text-sm font-medium text-[#FAF7F0] hover:bg-[#8C3D33] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
