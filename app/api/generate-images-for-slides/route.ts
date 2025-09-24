import { type NextRequest, NextResponse } from "next/server";
import { generateImageFromPrompt } from "@/lib/image-service";

interface SlideContent {
  title: string;
  bulletPoints: string[];
  narratorNotes: string[];
  imageUrl?: string;
}

// --- MODIFICATION START ---
/**
 * A wrapper function for generateImageFromPrompt that includes a retry mechanism.
 * This makes the image generation process more resilient to transient network
 * or API errors.
 *
 * @param prompt The prompt for the image generation.
 * @param retries The maximum number of times to retry on failure.
 * @param delay The delay in milliseconds between retries.
 * @returns A promise that resolves to the image URL string or null if all retries fail.
 */
async function generateImageWithRetry(
  prompt: string,
  retries = 3,
  delay = 1000,
): Promise<string | null> {
  for (let i = 0; i < retries; i++) {
    try {
      // Attempt to generate the image
      const imageUrl = await generateImageFromPrompt(prompt);
      return imageUrl; // If successful, return the URL immediately
    } catch (error) {
      console.error(
        `Image generation attempt ${i + 1} failed for prompt slice: "${prompt.substring(0, 150)}..."`,
        error,
      );
      // If this is not the last attempt, wait for the specified delay before retrying
      if (i < retries - 1) {
        console.log(`Retrying in ${delay / 1000} second(s)...`);
        await new Promise((res) => setTimeout(res, delay));
      }
    }
  }
  // If all retries have been exhausted, log the final failure and return null
  console.error(`All ${retries} attempts failed for the prompt.`);
  return null;
}
// --- MODIFICATION END ---


export async function POST(request: NextRequest) {
  try {
    // Check content length before parsing
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength) > 5 * 1024 * 1024) { // 5MB limit
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    }

    let requestData: { slides: SlideContent[] };
    try {
      requestData = await request.json();
    } catch (jsonError) {
      console.error("Failed to parse JSON:", jsonError);
      return NextResponse.json({ error: "Invalid JSON in request body" }, { status: 400 });
    }
    
    const { slides } = requestData;

    if (!slides || slides.length === 0) {
      return NextResponse.json({ success: false, error: "No slides provided" }, { status: 400 });
    }

    const updatedSlidesPromises = slides.map(async (slide) => {
      // If an image already exists, we skip generation for this slide.
      if (slide.imageUrl) {
        return slide;
      }

      // --- THIS IS THE NEW, CREATIVE PROMPT ---
      const imagePrompt = `
      You are a creative visual designer tasked with creating an engaging background image for a presentation slide.
      Your goal is to generate a powerful visual metaphor or a thematic, action-oriented illustration that captures the essence of the slide's content.

      Use the following slide content for inspiration:
      - Title: "${slide.title}"
      - Key Points: "${slide.bulletPoints.join(", ")}"

      IMPORTANT RULE: The image must NOT contain any text, words, letters, or numbers. It should be purely visual.

      The style should be clean, modern, and high-quality, suitable for a professional or educational setting. Aim for something users will enjoy while going through the slides and get more engaged with the content.

      For example, if the topic is 'Cybersecurity', an excellent image would be a person at a glowing terminal defending against abstract digital threats, not the word 'Cybersecurity'. If the topic is 'Team Collaboration', show a diverse group of people working together on a creative project.
      `;

      try {
        // --- MODIFICATION START ---
        // We now call the new function that includes retry logic.
        const imageUrl = await generateImageWithRetry(imagePrompt);

        // If an image URL was successfully generated, update the slide.
        if (imageUrl) {
          return { ...slide, imageUrl };
        }
        
        // If imageUrl is null, it means all retries failed. We log this and return the original slide.
        console.error(`Failed to generate image for slide "${slide.title}" after all retries.`);
        return slide;
        // --- MODIFICATION END ---
      } catch (error) {
        // This catch block will handle any unexpected errors during the process.
        console.error(`An unexpected error occurred while generating image for slide "${slide.title}":`, error);
        return slide;
      }
    });

    const updatedSlides = await Promise.all(updatedSlidesPromises);

    return NextResponse.json({
      success: true,
      updatedSlides,
    });

  } catch (error) {
    console.error("Batch image generation error:", error);
    return NextResponse.json({ error: "Failed to generate slide images" }, { status: 500 });
  }
}