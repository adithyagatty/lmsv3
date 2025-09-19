import { type NextRequest, NextResponse } from "next/server";
import { generateImageFromPrompt } from "@/lib/image-service";

interface SlideContent {
  title: string;
  bulletPoints: string[];
  narratorNotes: string[];
  imageUrl?: string;
}

export async function POST(request: NextRequest) {
  try {
    const { slides }: { slides: SlideContent[] } = await request.json();

    if (!slides || slides.length === 0) {
      return NextResponse.json({ success: false, error: "No slides provided" }, { status: 400 });
    }

    const updatedSlidesPromises = slides.map(async (slide) => {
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
        const imageUrl = await generateImageFromPrompt(imagePrompt);
        return { ...slide, imageUrl };
      } catch (error) {
        console.error(`Failed to generate image for slide "${slide.title}":`, error);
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