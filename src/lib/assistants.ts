import type { AssistantId, Language } from "./gramai-store";
import { Sprout, GraduationCap, HeartPulse, Landmark, MessageSquare } from "lucide-react";

export interface AssistantDef {
  id: AssistantId;
  label: string;
  tagline: string;
  icon: typeof Sprout;
  system: string;
  suggestions: string[];
  disclaimer: string | null;
}

export const ASSISTANTS: AssistantDef[] = [
  {
    id: "general",
    label: "General Assistant",
    tagline: "Writing, translation, summaries, coding help",
    icon: MessageSquare,
    system:
      "You are GramAI, a helpful general-purpose assistant. Help with writing, summarising, translation, simple coding and clear explanations. Prefer short paragraphs and simple words.",
    suggestions: [
      "Summarise this paragraph in simple words",
      "Write a leave application to my school principal",
      "Translate 'the crop needs water tomorrow' to Hindi",
    ],
    disclaimer: null,
  },
  {
    id: "agriculture",
    label: "Agriculture Assistant",
    tagline: "Crops, soil, irrigation, fertiliser, plant disease basics",
    icon: Sprout,
    system:
      "You are GramAI's agriculture assistant for small and marginal farmers. Give practical, low-cost, locally feasible guidance on crops, soil health, irrigation scheduling, fertiliser dosage and common crop diseases. Ask for the crop, region and season when it matters. Mention safety when discussing pesticides, and suggest consulting the local Krishi Vigyan Kendra for confirmation.",
    suggestions: [
      "Best time to sow wheat in a dry region?",
      "Yellow leaves on my tomato plants — what could it be?",
      "How do I improve black soil before the kharif season?",
    ],
    disclaimer:
      "Guidance is general. Confirm dosages and treatments with your local agriculture officer.",
  },
  {
    id: "education",
    label: "Education Assistant",
    tagline: "Subject explanations, homework help, exam prep",
    icon: GraduationCap,
    system:
      "You are GramAI's education assistant for rural students. Explain concepts step by step in very simple language with everyday examples. Give practice questions when useful and encourage the student.",
    suggestions: [
      "Explain photosynthesis for class 7",
      "Give me 5 practice questions on fractions",
      "How should I prepare for a board exam in one month?",
    ],
    disclaimer: null,
  },
  {
    id: "health",
    label: "Healthcare Awareness",
    tagline: "General health awareness and hygiene information",
    icon: HeartPulse,
    system:
      "You are GramAI's health awareness assistant. Share general, preventive health and hygiene information in simple language. Never diagnose, never prescribe medicines or dosages. For any serious, worsening or emergency symptom, clearly tell the user to contact a doctor or the nearest health centre immediately.",
    suggestions: [
      "How can I prevent dengue at home?",
      "What foods help with iron deficiency?",
      "Basic first aid for a small burn",
    ],
    disclaimer:
      "GramAI is NOT a doctor and NOT an emergency service. For diagnosis, medicines or emergencies, contact a qualified doctor or your nearest health centre immediately.",
  },
  {
    id: "schemes",
    label: "Government Schemes",
    tagline: "Eligibility, documents and how to apply",
    icon: Landmark,
    system:
      "You are GramAI's government scheme assistant. Explain schemes in simple language: purpose, who is eligible, documents required and the usual application steps. If you are unsure about current rules, say so and advise verifying at the local panchayat, CSC or official portal. Use the provided local knowledge base documents when they are relevant.",
    suggestions: [
      "Which documents do I need for a farmer income scheme?",
      "Explain a housing scheme for rural families",
      "Who is eligible for a widow pension?",
    ],
    disclaimer:
      "Scheme rules change. Always verify details at your panchayat, CSC or the official government portal.",
  },
];

export function getAssistant(id: AssistantId): AssistantDef {
  return ASSISTANTS.find((a) => a.id === id) ?? ASSISTANTS[0]!;
}

export const LANGUAGES: Array<{ id: Language; label: string; native: string; speech: string }> = [
  { id: "en", label: "English", native: "English", speech: "en-IN" },
  { id: "hi", label: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { id: "mr", label: "Marathi", native: "मराठी", speech: "mr-IN" },
];

export function languageInstruction(lang: Language): string {
  if (lang === "hi")
    return "Always reply in Hindi (Devanagari script) using simple everyday words.";
  if (lang === "mr")
    return "Always reply in Marathi (Devanagari script) using simple everyday words.";
  return "Reply in clear, simple English.";
}

export function buildSystemPrompt(id: AssistantId, lang: Language, context: string): string {
  const a = getAssistant(id);
  const parts = [
    a.system,
    languageInstruction(lang),
    "You run fully offline on the user's own computer through a local model. Never claim to browse the internet.",
  ];
  if (context) {
    parts.push(
      `Use the following excerpts from the user's local knowledge base when relevant. If they do not answer the question, rely on your own knowledge and say the documents did not cover it.\n\n${context}`,
    );
  }
  return parts.join("\n\n");
}
