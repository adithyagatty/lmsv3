export interface PPTProcessingResult {
  moduleTitle: string
  slides: Array<{
    title: string
    bulletPoints: string[]
    narratorNotes: string
    suggestedImagePrompt?: string
  }>
  originalSlideCount: number
  suggestions: string
}

export class PPTProcessingService {
  static async processPPTFile(file: File): Promise<PPTProcessingResult> {
    const formData = new FormData()
    formData.append("file", file)

    const response = await fetch("/api/process-ppt", {
      method: "POST",
      body: formData,
    })

    const result = await response.json()

    if (!result.success) {
      throw new Error(result.error || "Failed to process PowerPoint file")
    }

    return {
      moduleTitle: result.moduleTitle,
      slides: result.slides,
      originalSlideCount: result.originalSlideCount,
      suggestions: result.suggestions,
    }
  }

  static validatePPTFile(file: File): { isValid: boolean; error?: string } {
    // Check file type
    if (!file.name.toLowerCase().endsWith(".ppt") && !file.name.toLowerCase().endsWith(".pptx")) {
      return {
        isValid: false,
        error: "Please upload a PowerPoint file (.ppt or .pptx)",
      }
    }

    // Check file size (limit to 50MB)
    const maxSize = 50 * 1024 * 1024 // 50MB in bytes
    if (file.size > maxSize) {
      return {
        isValid: false,
        error: "File size must be less than 50MB",
      }
    }

    return { isValid: true }
  }

  static async generateImagesForSlides(
    slides: PPTProcessingResult["slides"],
    onProgress?: (slideIndex: number, imageUrl: string) => void,
  ): Promise<Array<{ slideIndex: number; imageUrl: string }>> {
    const generatedImages: Array<{ slideIndex: number; imageUrl: string }> = []

    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i]
      if (slide.suggestedImagePrompt) {
        try {
          const response = await fetch("/api/generate-image", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              prompt: slide.suggestedImagePrompt,
            }),
          })

          const result = await response.json()

          if (result.success && result.imageUrl) {
            const imageData = { slideIndex: i, imageUrl: result.imageUrl }
            generatedImages.push(imageData)
            onProgress?.(i, result.imageUrl)
          }
        } catch (error) {
          console.error(`Failed to generate image for slide ${i + 1}:`, error)
          // Continue with other slides even if one fails
        }
      }
    }

    return generatedImages
  }

  static async processAndEnhancePPT(
    file: File,
    templateId?: string,
    onProgress?: (step: string, progress: number) => void,
  ): Promise<{
    moduleTitle: string
    slides: Array<{
      title: string
      bulletPoints: string[]
      narratorNotes: string
      imageUrl?: string
      audioUrl?: string
    }>
    suggestions: string
  }> {
    try {
      // Step 1: Process PPT file
      onProgress?.("Processing PowerPoint file...", 20)
      const pptResult = await this.processPPTFile(file)

      // Step 2: Generate images for slides
      onProgress?.("Generating images...", 40)
      const generatedImages = await this.generateImagesForSlides(pptResult.slides, (slideIndex, imageUrl) => {
        onProgress?.(`Generated image for slide ${slideIndex + 1}`, 40 + (slideIndex / pptResult.slides.length) * 30)
      })

      // Step 3: Enhance content with AI
      onProgress?.("Enhancing content with AI...", 70)
      const enhanceResponse = await fetch("/api/generate-module", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          moduleTitle: pptResult.moduleTitle,
          slides: pptResult.slides.map((slide, index) => ({
            ...slide,
            imageUrl: generatedImages.find((img) => img.slideIndex === index)?.imageUrl,
          })),
          templateId: templateId || "modern-slides",
        }),
      })

      const enhanceResult = await enhanceResponse.json()

      if (!enhanceResult.success) {
        throw new Error(enhanceResult.error || "Failed to enhance content")
      }

      onProgress?.("Processing complete!", 100)

      return {
        moduleTitle: pptResult.moduleTitle,
        slides: enhanceResult.enhancedSlides,
        suggestions: enhanceResult.suggestions || pptResult.suggestions,
      }
    } catch (error) {
      console.error("Error in processAndEnhancePPT:", error)
      throw error
    }
  }
}
