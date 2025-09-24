import { type NextRequest, NextResponse } from "next/server"
import { generateImageFromPrompt } from "@/lib/image-service"

interface GenerateImagesRequest {
  title: string
  bulletPoints: string[] // We only need the text for the prompt
}

export async function POST(request: NextRequest) {
  try {
    // Check content length before parsing
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength) > 5 * 1024 * 1024) { // 5MB limit
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    }

    let requestData: GenerateImagesRequest;
    try {
      requestData = await request.json();
    } catch (jsonError) {
      console.error("Failed to parse JSON:", jsonError);
      return NextResponse.json({ error: "Invalid JSON in request body" }, { status: 400 });
    }
    
    const { title, bulletPoints } = requestData;

    if (!title || !bulletPoints || bulletPoints.length === 0) {
      return NextResponse.json({ error: "Slide title and bullet points are required" }, { status: 400 })
    }

    // --- The Core Logic: A Sophisticated, Context-Aware Prompt ---

    // 1. Create a shared context for style consistency.
    const overallContext = `
      Overall Slide Theme: "${title}"
      Key Topics: ${bulletPoints.join(", ")}
    `

    // 2. Create a generation promise for each bullet point.
    const imagePromises = bulletPoints.map((pointText) => {
      const imagePrompt = `
        You are a cohesive visual designer creating a set of illustrations for a single presentation slide. 
        Your goal is to ensure all images share a consistent and complementary artistic style.

        **Overall Context:**
        ${overallContext}

        ---

        **Your Specific Task:**
        Generate a visually engaging and relevant image for the following key point:
        "${pointText}"

        **CRITICAL STYLE RULES:**
        - **Style:** Maintain a clean, modern, vector illustration style. Use a consistent color palette that feels professional and educational.
        - **Consistency:** The image should feel like it belongs to the same family as other images generated from the overall context above.
        - **NO TEXT:** The image must NOT contain any text, words, letters, or numbers. It must be purely visual.
        - **Relevance:** The image must be a powerful visual metaphor or a clear representation of the specific key point it is for.
      `
      // We pass this complex prompt to our existing image generation service.
      return generateImageFromPrompt(imagePrompt)
    })

    // 3. Execute all promises and handle failures gracefully.
    // Promise.allSettled is used to ensure that even if one image fails, the others will still be processed.
    const results = await Promise.allSettled(imagePromises)

    const newImageUrls = results.map((result, index) => {
      if (result.status === "fulfilled") {
        return result.value // The imageUrl string
      } else {
        console.error(`Failed to generate image for bullet point ${index}:`, result.reason)
        return null // Return null for any failed image
      }
    })

    return NextResponse.json({
      success: true,
      imageUrls: newImageUrls,
    })
  } catch (error) {
    console.error("Batch bullet image generation error:", error)
    return NextResponse.json({ error: "Failed to generate images for bullet points" }, { status: 500 })
  }
}