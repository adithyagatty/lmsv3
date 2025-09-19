// --- START OF app/api/generate-voice/route.ts MODIFICATION ---

import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { text, slideIndex, voice = "en-US-Chirp3-HD-Achernar" } = await request.json()
    console.log("Received request for voice generation:", { text, slideIndex, voice });

    if (!text || typeof text !== "string") {
      console.error("Validation Error: Text is required for voice generation.");
      return NextResponse.json({ success: false, error: "Text is required for voice generation" }, { status: 400 })
    }

    const googleTTSApiKey = process.env.GOOGLE_TTS_API_KEY
    if (!googleTTSApiKey) {
      console.error("Configuration Error: GOOGLE_TTS_API_KEY is not configured.");
      return NextResponse.json({ success: false, error: "Google TTS API key not configured" }, { status: 500 })
    }

    // --- FIX: Dynamically determine the language code from the voice ID ---
    const languageCode = voice.split("-").slice(0, 2).join("-");
    console.log(`Using Language Code: ${languageCode} for Voice: ${voice}`);
    // --- END FIX ---

    const requestBody = {
      audioConfig: {
        audioEncoding: "MP3",
        effectsProfileId: ["small-bluetooth-speaker-class-device"],
        pitch: 0,
        speakingRate: 1,
      },
      input: {
        text: text,
      },
      voice: {
        // --- FIX: Use the dynamic languageCode variable ---
        languageCode: languageCode,
        // --- END FIX ---
        name: voice,
      },
    }

    const response = await fetch(`https://texttospeech.googleapis.com/v1beta1/text:synthesize?key=${googleTTSApiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error("Google TTS API error:", JSON.stringify(errorData, null, 2))
      return NextResponse.json({ success: false, error: "Failed to generate voice with Google TTS" }, { status: 500 })
    }

    const data = await response.json()

    // The audio content is base64 encoded
    const audioBase64 = data.audioContent
    const audioUrl = `data:audio/mp3;base64,${audioBase64}`

    return NextResponse.json({
      success: true,
      audioUrl,
      text,
      slideIndex,
      voice,
    })
  } catch (error) {
    console.error("Voice generation error:", error)
    return NextResponse.json({ success: false, error: "Failed to generate voice" }, { status: 500 })
  }
}

// --- END OF app/api/generate-voice/route.ts MODIFICATION ---