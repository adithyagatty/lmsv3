import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
if (!apiKey) {
  throw new Error("Google AI API key not configured");
}
const genAI = new GoogleGenerativeAI(apiKey);

// This is the model you confirmed works for image generation.
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash-image-preview",
  generationConfig: {
    responseMimeType: "application/json",
    responseSchema: {
      type: SchemaType.OBJECT,
      properties: {
        description: { type: SchemaType.STRING },
        image: { type: SchemaType.STRING }, // This is an older schema, modern ones return inlineData
      },
    },
  },
});

/**
 * Generates an image from a text prompt and returns its data URL.
 * @param prompt The text prompt to generate an image from.
 * @returns A promise that resolves to the image data URL (e.g., "data:image/png;base64,...").
 */
export async function generateImageFromPrompt(prompt: string): Promise<string> {
  console.log("Generating image with prompt:", prompt);

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      candidateCount: 1,
      maxOutputTokens: 8192,
      temperature: 0.7,
    },
  });

  const response = await result.response;
  const candidates = response.candidates;

  if (!candidates || candidates.length === 0) {
    console.error("No candidates in response for prompt:", prompt);
    throw new Error("No image generated from the API");
  }

  let imageData = null;
  for (const candidate of candidates) {
    if (candidate.content && candidate.content.parts) {
      for (const part of candidate.content.parts) {
        if (part.inlineData) {
          imageData = part.inlineData;
          break;
        }
      }
    }
    if (imageData) break;
  }

  if (!imageData) {
    console.error("No inlineData found in any candidate for prompt:", prompt);
    throw new Error("No image data found in the API response");
  }

  const mimeType = imageData.mimeType || "image/png";
  const data = imageData.data;
  return `data:${mimeType};base64,${data}`;
}