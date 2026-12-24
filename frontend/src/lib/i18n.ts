import type { Language } from "@/store/useExplorerStore";

export const UI_TEXT = {
  en: {
    brandTitle: "Bengal: A Journey Through Time",
    brandSubtitle: "Mankar College · Department of Computer Science Exhibition",
    landingHeading: "One Bengal. Centuries of Stories.",
    landingSubheading:
      "Travel through time and discover how Bengal's landscapes, people, culture, and history have transformed across centuries.",
    searchPlaceholder: "Search a Bengal place (e.g., Bardhaman, Murshidabad, Mankar, Kolkata, Dhaka)...",
    beginJourney: "Begin Your Journey",
    openExplorer: "Open Historical Explorer",
    exhibitionMode: "Exhibition Mode",
    exitExhibition: "Exit Exhibition",
    resetJourney: "Reset Journey",
    refreshResearch: "Refresh Research",
    tabs: {
      overview: "Historical Record",
      photos: "Photographs",
      guide: "AI Guide",
      reconstruction: "3D View",
      sources: "Sources",
    },
    sections: {
      political_administration: "Political Administration",
      architecture: "Architecture & Monuments",
      social_life: "Social Life",
      cultural_developments: "Cultural Developments",
      economic_activities: "Economic Activities",
      transportation: "Transportation",
      education: "Education",
      personalities: "Significant Personalities",
    },
    timelinePlay: "Play Through Time",
    timelinePause: "Pause",
    prevEvent: "Previous Event",
    nextEvent: "Next Event",
    audioListen: "Listen to Audio Guide",
    audioStop: "Stop Audio",
    noLocationSelected: "Search any town, district, or landmark in historical Bengal to begin.",
  },
  bn: {
    brandTitle: "বাংলা: সময়ের সাথে এক যাত্রা",
    brandSubtitle: "মানকর কলেজ · কম্পিউটার সায়েন্স বিভাগ প্রদর্শনী",
    landingHeading: "একই বাংলা। শতাব্দীর পর শতাব্দীর গল্প।",
    landingSubheading:
      "সময়ের সাথে ভ্রমণ করুন এবং জানুন কীভাবে বাংলার ভূগোল, মানুষ, সংস্কৃতি ও ইতিহাস শতাব্দীর পর শতাব্দী ধরে রূপান্তরিত হয়েছে।",
    searchPlaceholder: "বাংলার যেকোনো স্থান খুঁজুন (যেমন: বর্ধমান, মুর্শিদাবাদ, মানকর, কলকাতা, ঢাকা)...",
    beginJourney: "যাত্রা শুরু করুন",
    openExplorer: "ইতিহাস অন্বেষক খুলুন",
    exhibitionMode: "প্রদর্শনী মোড",
    exitExhibition: "প্রদর্শনী বন্ধ করুন",
    resetJourney: "নতুন যাত্রা",
    refreshResearch: "তথ্য হালনাগাদ",
    tabs: {
      overview: "ঐতিহাসিক বিবরণ",
      photos: "আলোকচিত্র",
      guide: "এআই গাইড",
      reconstruction: "ত্রিমাত্রিক দৃশ্য",
      sources: "তথ্যসূত্র",
    },
    sections: {
      political_administration: "রাজনৈতিক ও প্রশাসনিক ইতিহাস",
      architecture: "স্থাপত্য ও নিদর্শন",
      social_life: "সামাজিক জীবন",
      cultural_developments: "সাংস্কৃতিক বিকাশ",
      economic_activities: "অর্থনৈতিক কর্মকাণ্ড",
      transportation: "পরিবহন ও যোগাযোগ",
      education: "শিক্ষা ব্যবস্থা",
      personalities: "বিশিষ্ট ব্যক্তিত্ব",
    },
    timelinePlay: "সময়ের প্রবাহ চালান",
    timelinePause: "থামান",
    prevEvent: "পূর্ববর্তী ঘটনা",
    nextEvent: "পরবর্তী ঘটনা",
    audioListen: "অডিও গাইড শুনুন",
    audioStop: "অডিও থামান",
    noLocationSelected: "যাত্রা শুরু করতে ঐতিহাসিক বাংলার যেকোনো স্থান অনুসন্ধান করুন।",
  },
} as const;

export function t(lang: Language) {
  return UI_TEXT[lang];
}
