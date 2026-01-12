import { GoogleGenAI } from "@google/genai";

let ai: GoogleGenAI | null = null;

try {
  if (process.env.API_KEY) {
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
} catch (e) {
  console.error("Failed to initialize Gemini AI", e);
}

const FALLBACK_COMMENTARY = [
  "What a match!",
  "Unbelievable scenes here!",
  "Great play from the team.",
  "The crowd is going wild!",
  "End to end stuff!",
  "Tactical masterclass."
];

export const generateMatchCommentary = async (
  event: 'GOAL' | 'START' | 'END',
  scorer?: string,
  teamName?: string,
  score?: { home: number; away: number }
): Promise<string> => {
  if (!ai) return "Commentary unavailable (API Key missing).";

  const model = "gemini-3-flash-preview";
  let prompt = "";

  if (event === 'START') {
    prompt = `You are an energetic football commentator. The match is about to begin! The home team is "${teamName}". Write a 1-sentence hype intro.`;
  } else if (event === 'GOAL') {
    prompt = `You are a football commentator. GOAL! ${scorer} scored for the home team "${teamName}". Current score is Home: ${score?.home}, Away: ${score?.away}. Write a very short, 1-sentence enthusiastic scream about the goal.`;
  } else if (event === 'END') {
    prompt = `You are a football commentator. The match ended. Score: Home ${score?.home} - ${score?.away} Away. Write a 1-sentence summary of the result for team "${teamName}".`;
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
    });
    return response.text.trim();
  } catch (error: any) {
    // Graceful degradation for Rate Limits or Quota Exceeded
    if (error.status === 429 || error.error?.code === 429 || error.message?.includes('429')) {
      console.warn("Gemini API Rate Limit hit. Using fallback commentary.");
      return FALLBACK_COMMENTARY[Math.floor(Math.random() * FALLBACK_COMMENTARY.length)];
    }
    
    console.error("Gemini API Error:", error);
    return "What a match!";
  }
};