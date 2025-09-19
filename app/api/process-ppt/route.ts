import { type NextRequest, NextResponse } from "next/server"
import { DOMParser } from "xmldom" // <-- IMPORT THE CORRECT PARSER

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const apiKey = formData.get("apiKey") as string

    if (!file) {
      return NextResponse.json(
        {
          success: false,
          error: "No file provided",
        },
        { status: 400 },
      )
    }

    if (!file.name.endsWith(".pptx")) {
      return NextResponse.json(
        {
          success: false,
          error: "Please upload a PowerPoint file (.pptx)",
        },
        { status: 400 },
      )
    }

    // Convert file to buffer for processing
    const buffer = Buffer.from(await file.arrayBuffer())

    const extractedSlides = await extractPPTContentFromBuffer(buffer)

    if (extractedSlides.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No slides found in the PowerPoint file. The file might be empty, password-protected, or in an unsupported format.",
        },
        { status: 400 },
      )
    }

    const result = {
      success: true,
      rawContent: extractedSlides,
      formattedContent: apiKey ? await processAllSlidesWithGemini(extractedSlides, apiKey) : null,
      slideCount: extractedSlides.length,
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("PPT processing error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to process PowerPoint file. Please ensure it's a valid PPTX file.",
      },
      { status: 500 },
    )
  }
}

async function extractPPTContentFromBuffer(buffer: Buffer) {
  const JSZip = (await import("jszip")).default

  try {
    const zip = await JSZip.loadAsync(buffer)
    const slideData: Array<{ number: number; content: string; notes: string }> = []

    if (!zip.files["[Content_Types].xml"]) {
      throw new Error("Invalid PowerPoint file format")
    }

    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => {
        const numA = Number.parseInt(a.match(/slide(\d+)\.xml/)![1])
        const numB = Number.parseInt(b.match(/slide(\d+)\.xml/)![1])
        return numA - numB
      })

    if (slideFiles.length === 0) {
      // This can happen with PPT files saved from other software like Google Slides
      console.warn("No slide files found matching the pattern 'ppt/slides/slide*.xml'");
      return [];
    }

    for (let i = 0; i < slideFiles.length; i++) {
      try {
        const slideNumber = Number.parseInt(slideFiles[i].match(/slide(\d+)\.xml/)![1])

        const slideXml = await zip.files[slideFiles[i]].async("string")
        const slideText = extractTextFromXml(slideXml)

        const notesRelFile = `ppt/slides/_rels/slide${slideNumber}.xml.rels`
        let notesText = ""
        if (zip.files[notesRelFile]) {
          const relsXml = await zip.files[notesRelFile].async("string")
          const notesMatch = relsXml.match(/Target="\.\.\/notesSlides\/notesSlide\d+\.xml"/)
          if (notesMatch) {
            const notesFile = `ppt/notesSlides/${notesMatch[0].split("/").pop()!.slice(0, -1)}`
            if (zip.files[notesFile]) {
              const notesXml = await zip.files[notesFile].async("string")
              notesText = extractNotesFromXml(notesXml)
            }
          }
        }

        slideData.push({
          number: slideNumber,
          content: slideText,
          notes: notesText,
        })
      } catch (slideError) {
        console.error(`Error processing slide ${i + 1}:`, slideError)
        continue
      }
    }

    return slideData.sort((a, b) => a.number - b.number)
  } catch (error) {
    console.error("Error extracting PPT content:", error)
    throw error
  }
}

// CORRECTED FUNCTION
function extractTextFromXml(xmlString: string): string {
  try {
    // Use the xmldom parser
    const xmlDoc = new DOMParser().parseFromString(xmlString, "text/xml")
    
    const paragraphs = xmlDoc.getElementsByTagName("a:p")
    const slideText = []
    for (let i = 0; i < paragraphs.length; i++) {
        const p = paragraphs[i];
        const textNodes = p.getElementsByTagName("a:t");
        let paragraphText = "";
        for (let j = 0; j < textNodes.length; j++) {
            if (textNodes[j].textContent) {
                paragraphText += textNodes[j].textContent;
            }
        }
        if (paragraphText.trim()) {
            slideText.push(paragraphText.trim());
        }
    }
    return slideText.join("\n")
  } catch (error) {
    console.error("Error extracting text from XML:", error)
    return ""
  }
}

// CORRECTED FUNCTION
function extractNotesFromXml(xmlString: string): string {
  try {
    // Use the xmldom parser
    const xmlDoc = new DOMParser().parseFromString(xmlString, "text/xml")

    const paragraphs = xmlDoc.getElementsByTagName("a:p")
    const notes = []
    for (let i = 0; i < paragraphs.length; i++) {
        const p = paragraphs[i];
        const textNodes = p.getElementsByTagName("a:t");
        let paragraphText = "";
        for (let j = 0; j < textNodes.length; j++) {
            if (textNodes[j].textContent) {
                paragraphText += textNodes[j].textContent;
            }
        }
        if (paragraphText.trim()) {
            notes.push(paragraphText.trim());
        }
    }

    const allText = notes.join("\n").trim()

    return allText.replace(/Click to add notes/gi, "").trim()
  } catch (error) {
    console.error("Error extracting notes from XML:", error)
    return ""
  }
}

async function processAllSlidesWithGemini(extractedSlides: any[], apiKey: string) {
  // ... (this function remains unchanged)
  const formattedSlides = []

  for (const slide of extractedSlides) {
    if (slide.content && slide.content.trim()) {
      try {
        const formattedContent = await formatWithGemini(slide.content, apiKey)
        formattedSlides.push({
          number: slide.number,
          content: formattedContent,
          notes: slide.notes,
        })
      } catch (error) {
        console.error(`Error formatting slide ${slide.number}:`, error)
        formattedSlides.push({
          number: slide.number,
          content: slide.content,
          notes: slide.notes,
          error: error instanceof Error ? error.message : "An unknown error occurred",
        })
      }
    } else {
      formattedSlides.push({
        number: slide.number,
        content: slide.content,
        notes: slide.notes,
      })
    }
  }

  return formattedSlides
}

async function formatWithGemini(content: string, apiKey: string) {
    // ... (this function remains unchanged)
    const prompt = `Your task is to reformat the text below into clean HTML. Use <ul> for bullet points and <p> for paragraphs.
IMPORTANT: Your entire response must ONLY be the HTML content itself. Do not include any introductory phrases, explanations, markdown code fences (\`\`\`), or any text outside of the HTML tags.

Here is the text to format:
---
${content}`

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
        },
      }),
    },
  )

  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error?.message || "Failed to format with Gemini")
  }

  const data = await response.json()

  if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
    throw new Error("No formatted content received from Gemini")
  }

  const formattedText = data.candidates[0].content.parts[0].text

  // Clean up the response like reference HTML
  let cleanedText = formattedText.trim()
  cleanedText = cleanedText.replace(/^```(?:html|markdown)\n?/i, "").replace(/```\n?$/, "")

  return cleanedText
}