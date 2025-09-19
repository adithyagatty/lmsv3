// --- START OF app/api/generate-voice-multiple/route.ts MODIFICATION ---

import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { narratorNotes, slideIndex, voice = "en-US-Chirp3-HD-Achernar" } = await request.json()
    console.log("Received request for multiple voice generation:", { narratorNotes, slideIndex, voice })

    if (!narratorNotes || !Array.isArray(narratorNotes) || narratorNotes.length === 0) {
      console.error("Validation Error: Narrator notes array is required for voice generation.")
      return NextResponse.json(
        { success: false, error: "Narrator notes array is required for voice generation" },
        { status: 400 },
      )
    }

    const googleTTSApiKey = process.env.GOOGLE_TTS_API_KEY
    if (!googleTTSApiKey) {
      console.error("Configuration Error: GOOGLE_TTS_API_KEY is not configured.")
      return NextResponse.json({ success: false, error: "Google TTS API key not configured" }, { status: 500 })
    }

    // --- FIX: Dynamically determine the language code from the voice ID ---
    const languageCode = voice.split("-").slice(0, 2).join("-");
    console.log(`Using Language Code: ${languageCode} for Voice: ${voice}`);
    // --- END FIX ---

    // Generate audio for each narrator note
    const audioResults = []

    for (let i = 0; i < narratorNotes.length; i++) {
      const text = narratorNotes[i]

      if (!text || typeof text !== "string" || text.trim() === "") {
        console.log(`Skipping empty narrator note at index ${i}`)
        audioResults.push(null)
        continue
      }

      const requestBody = {
        audioConfig: {
          audioEncoding: "MP3",
          effectsProfileId: ["small-bluetooth-speaker-class-device"],
          pitch: 0,
          speakingRate: 1,
        },
        input: {
          text: text.trim(),
        },
        voice: {
          // --- FIX: Use the dynamic languageCode variable ---
          languageCode: languageCode,
          // --- END FIX ---
          name: voice,
        },
      }

      try {
        const response = await fetch(
          `https://texttospeech.googleapis.com/v1beta1/text:synthesize?key=${googleTTSApiKey}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(requestBody),
          },
        )

        if (!response.ok) {
          const errorData = await response.json()
          console.error(`Google TTS API error for note ${i}:`, JSON.stringify(errorData, null, 2))
          audioResults.push(null)
          continue
        }

        const data = await response.json()
        const audioBase64 = data.audioContent
        const audioUrl = `data:audio/mp3;base64,${audioBase64}`

        audioResults.push({
          index: i,
          text: text,
          audioUrl: audioUrl,
        })

        console.log(`Generated audio for narrator note ${i}`)
      } catch (error) {
        console.error(`Error generating audio for note ${i}:`, error)
        audioResults.push(null)
      }
    }

    return NextResponse.json({
      success: true,
      audioFiles: audioResults,
      slideIndex,
      voice,
    })
  } catch (error) {
    console.error("Multiple voice generation error:", error)
    return NextResponse.json({ success: false, error: "Failed to generate multiple voices" }, { status: 500 })
  }
}

// --- END OF app/api/generate-voice-multiple/route.ts MODIFICATION ---