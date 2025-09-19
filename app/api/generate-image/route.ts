import { type NextRequest, NextResponse } from "next/server";
import { generateImageFromPrompt } from "@/lib/image-service";

export async function POST(request: NextRequest) {
  let prompt = "Unknown";
  try {
    const body = await request.json();
    prompt = body.prompt;

    if (!prompt) {
      return NextResponse.json({ success: false, error: "Prompt is required" }, { status: 400 });
    }

    const imageUrl = await generateImageFromPrompt(prompt);

    return NextResponse.json({
      success: true,
      imageUrl,
      prompt,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Image generation error:", error);
    const placeholderUrl = `/placeholder.svg?height=400&width=600&text=${encodeURIComponent("Image Generation Error")}`;
    return NextResponse.json({
      success: true,
      imageUrl: placeholderUrl,
      prompt: prompt,
      timestamp: Date.now(),
      isPlaceholder: true,
      error: error instanceof Error ? error.message : "Failed to generate image",
    });
  }
}