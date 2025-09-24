import { type NextRequest, NextResponse } from "next/server"
import { HTMLGenerator } from "@/lib/html-generator-new"
import { BankHTMLGenerator } from "@/lib/html-generator-bank"

// --- MODIFICATION START ---
interface BulletPoint {
  text: string
  imageUrl?: string
}

interface SlideContent {
  title: string
  bulletPoints: BulletPoint[] // Updated interface
  narratorNotes?: string[]
  audioUrl?: string
  imageUrl?: string
  audioData?: { [noteIndex: number]: string }
}

interface GeneratorSlideContent {
  title: string
  bulletPoints: BulletPoint[] // Updated interface
  narratorNotes: string[]
  audioUrl?: string
  imageUrl?: string
  audioData?: { [noteIndex: number]: string }
}
// --- MODIFICATION END ---

interface GenerateHTMLRequest {
  moduleTitle: string
  slides: SlideContent[]
  templateId: string
  audioUrls?: { [key: number]: string }
  narratorAudioData?: { [slideIndex: number]: { [noteIndex: number]: string } }
}

export async function POST(request: NextRequest) {
  try {
    // Check content length before parsing
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) { // 10MB limit
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    }

    let requestData: GenerateHTMLRequest;
    try {
      requestData = await request.json();
    } catch (jsonError) {
      console.error("Failed to parse JSON:", jsonError);
      return NextResponse.json({ error: "Invalid JSON in request body" }, { status: 400 });
    }
    
    const { moduleTitle, slides, templateId, audioUrls, narratorAudioData } = requestData;

    console.log("Generate HTML request:", {
      moduleTitle,
      slidesCount: slides.length,
      templateId,
      hasAudioUrls: !!audioUrls,
      hasNarratorAudioData: !!narratorAudioData,
    })

    if (!moduleTitle || !slides || slides.length === 0) {
      console.error("Missing required fields:", { moduleTitle: !!moduleTitle, slidesCount: slides?.length })
      return NextResponse.json({ error: "Module title and slides are required" }, { status: 400 })
    }

    // Validate slides content
    for (const slide of slides) {
      if (!slide.title || !slide.bulletPoints || slide.bulletPoints.length === 0) {
        return NextResponse.json(
          { error: "All slides must have titles and at least one bullet point" },
          { status: 400 },
        )
      }
    }

    console.log("Audio URLs received:", audioUrls)
    console.log("Narrator audio data received:", narratorAudioData)
    const slidesWithAudio: GeneratorSlideContent[] = slides.map((slide, index) => ({
      ...slide,
      narratorNotes: slide.narratorNotes || [], // Ensure narratorNotes is an array
      audioUrl: audioUrls?.[index] || slide.audioUrl, // Merge audio URL
      audioData: narratorAudioData?.[index] || slide.audioData || {}, // Merge individual narrator audio data
    }))
    console.log(
      "Slides with audio:",
      slidesWithAudio.map((s) => ({
        title: s.title,
        hasAudio: !!s.audioUrl,
        hasAudioData: Object.keys(s.audioData || {}).length > 0,
      })),
    )

    const html =
      templateId === "bank-template"
        ? await BankHTMLGenerator.generate(moduleTitle, slidesWithAudio.map(slide => ({
            ...slide,
            narratorNotes: slide.narratorNotes.join(' '),
            // bank template might need bullet points as strings, ensure compatibility
            bulletPoints: slide.bulletPoints.map(p => p.text),
          })), templateId)
        : HTMLGenerator.generate(moduleTitle, slidesWithAudio, templateId)

    return NextResponse.json({
      success: true,
      html,
      filename: `${moduleTitle.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase()}_module.html`,
    })
  } catch (error) {
    console.error("Error generating HTML:", error)
    return NextResponse.json({ error: "Failed to generate HTML" }, { status: 500 })
  }
}