import { type NextRequest, NextResponse } from "next/server"
import { generateText } from "ai"
import { google } from "@ai-sdk/google"

// NOTE: Added narratorNotes and imageUrl to provide more context to the AI
interface SlideContent {
  title: string
  bulletPoints: string[]
  narratorNotes: string[] // Changed from string to string[]
  imageUrl?: string
}

interface GenerateModuleRequest {
  moduleTitle: string
  slides: SlideContent[]
  templateId: string
}

export async function POST(request: NextRequest) {
  try {
    const { moduleTitle, slides, templateId }: GenerateModuleRequest = await request.json()

    console.log("Generate module request:", { moduleTitle, slidesCount: slides.length, templateId })

    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
    if (!apiKey) {
      console.error("Missing GOOGLE_GENERATIVE_AI_API_KEY")
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 })
    }

    console.log("[v0] API key found, length:", apiKey.length)

    // Create a detailed prompt for Gemini to enhance the content
    const prompt = `
You are an expert instructional designer creating engaging LMS content. 

Module Title: ${moduleTitle}
Template: ${templateId}

Current slides content:
${slides
  .map(
    (slide, index) => `
Slide ${index + 1}: ${slide.title}
Bullet Points:
${slide.bulletPoints.map((point) => `- ${point}`).join("\n")}
`,
  )
  .join("\n")}

Please enhance this content by:
1. Improving the slide titles to be more engaging and educational
2. Expanding bullet points with more detailed, actionable content
3. Adding educational context and examples where appropriate
4. Ensuring content flows logically from slide to slide
5. Making the language appropriate for adult learners

For each slide, also provide a concise, descriptive suggestion for a relevant background image. This suggestion will be used to find a suitable stock photo or illustration.
Also, write detailed narrator notes for each slide. The notes should be a script that a voice actor can read. It should elaborate on the bullet points and provide a smooth, educational narrative.
Return the enhanced content in the same JSON structure with improved titles, bullet points, image suggestions, and narrator notes. Keep the same number of slides but make the content more comprehensive and engaging.

Response format:
{
  "enhancedSlides": [
    {
      "title": "Enhanced slide title",
      "bulletPoints": ["Enhanced bullet point 1", "Enhanced bullet point 2", ...],
      "imageSuggestion": "A descriptive search term for a relevant image",
      "narratorNotes": ["Narrator note 1", "Narrator note 2", ...]  // Changed to array
    }
  ],
  "suggestions": "Any additional suggestions for the module"
}
`

    let text

    try {
      const result = await generateText({
        model: google("gemini-1.5-flash"),
        prompt,
        temperature: 0.7,
      })
      text = result.text
    } catch (e) {
      console.error("Error generating text with Gemini:", e)
      // Return a generic error response to the client
      return NextResponse.json({ error: "Failed to generate text content from AI model." }, { status: 500 })
    }

    // Parse the AI response
    let enhancedContent
    try {
      enhancedContent = JSON.parse(text)
    } catch (parseError) {
      // If JSON parsing fails, return original content with AI suggestions
      enhancedContent = {
        enhancedSlides: slides,
        suggestions: text,
      }
    }

    // NOTE: This is the new, correct implementation
    // It now orchestrates the entire module generation process

    const enhancedSlides = enhancedContent.enhancedSlides || slides

    // Generate voice for each slide with individual narrator note audio files
    const audioGenerationPromises = enhancedSlides.map(async (slide: any, index: number) => {
      try {
        // Handle both array and string formats for backward compatibility
        let narratorNotes: string[] = []

        if (Array.isArray(slide.narratorNotes)) {
          narratorNotes = slide.narratorNotes.filter((note: string) => note && note.trim())
        } else if (typeof slide.narratorNotes === "string" && slide.narratorNotes.trim()) {
          // Split string into array for individual processing
          narratorNotes = slide.narratorNotes
            .split(".")
            .map((note: string) => note.trim())
            .filter((note: string) => note)
        }

        // If no narrator notes, create fallback from bullet points
        if (narratorNotes.length === 0) {
          narratorNotes = slide.bulletPoints?.filter((point: string) => point && point.trim()) || []
          console.log(`[v0] Using fallback narrator notes for slide ${index + 1} from bullet points`)
        }

        // Skip voice generation if still no notes
        if (narratorNotes.length === 0) {
          console.log(`[v0] Skipping voice generation for slide ${index + 1} - no narrator notes available`)
          return { ...slide, audioFiles: [] }
        }

        console.log(
          `[v0] Generating ${narratorNotes.length} individual voice files for slide ${index + 1}: "${slide.title}"`,
        )

        const voiceResponse = await fetch(new URL("/api/generate-voice-multiple", request.url), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            narratorNotes: narratorNotes,
            slideIndex: index,
          }),
        })

        if (!voiceResponse.ok) {
          const errorResponse = await voiceResponse.json()
          console.error(`Failed to generate multiple voices for slide: ${slide.title}`, errorResponse)
          return { ...slide, audioFiles: [] }
        }

        const { audioFiles } = await voiceResponse.json()
        console.log(`[v0] Successfully generated ${audioFiles?.length || 0} voice files for slide ${index + 1}`)
        return { ...slide, audioFiles: audioFiles || [] }
      } catch (e) {
        console.error(`Error generating voice for slide: ${slide.title}`, e)
        return { ...slide, audioFiles: [] }
      }
    })

    const slidesWithAudio = await Promise.all(audioGenerationPromises)

    // Return the enhanced content as JSON for the frontend
    return NextResponse.json({
      success: true,
      enhancedSlides: slidesWithAudio,
      suggestions: enhancedContent.suggestions || "Content has been enhanced with AI assistance.",
    })
  } catch (error) {
    console.error("Error generating module:", error)
    return NextResponse.json({ error: "Failed to generate module content" }, { status: 500 })
  }
}