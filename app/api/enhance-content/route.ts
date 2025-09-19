import { type NextRequest, NextResponse } from "next/server"
import { generateText } from "ai"
import { google } from "@ai-sdk/google"

interface EnhanceContentRequest {
  content: string
  type: "title" | "bullet-point"
  context?: string
}

export async function POST(request: NextRequest) {
  try {
    const { content, type, context }: EnhanceContentRequest = await request.json()

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 })
    }

    let prompt = ""

    if (type === "title") {
      prompt = `
Improve this slide title to be more engaging and educational:
"${content}"

Context: ${context || "General educational content"}

Make it:
- Clear and descriptive
- Engaging for adult learners
- Professional but approachable
- Action-oriented when appropriate

Return only the improved title, nothing else.
`
    } else if (type === "bullet-point") {
      prompt = `
Enhance this bullet point to be more detailed and actionable:
"${content}"

Context: ${context || "General educational content"}

Make it:
- More specific and detailed
- Include practical examples when relevant
- Actionable for learners
- Clear and concise
- Educational and informative

Return only the enhanced bullet point, nothing else.
`
    }

    const { text } = await generateText({
      model: google("gemini-1.5-pro"),
      prompt,
      
      temperature: 0.6,
    })

    return NextResponse.json({
      success: true,
      enhancedContent: text.trim(),
      originalContent: content,
    })
  } catch (error) {
    console.error("Error enhancing content:", error)
    return NextResponse.json({ error: "Failed to enhance content" }, { status: 500 })
  }
}
