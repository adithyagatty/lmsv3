"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ChevronLeft, ChevronRight, Play, Pause } from "lucide-react"

interface SlideContent {
  title: string
  bulletPoints: string[]
}

interface LivePreviewProps {
  moduleTitle: string
  slides: SlideContent[]
  templateId: string
  templateName: string
}

export function LivePreview({ moduleTitle, slides, templateId, templateName }: LivePreviewProps) {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [isAutoPlay, setIsAutoPlay] = useState(false)

  useEffect(() => {
    if (isAutoPlay && slides.length > 1) {
      const interval = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % slides.length)
      }, 3000)
      return () => clearInterval(interval)
    }
  }, [isAutoPlay, slides.length])

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length)
  }

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)
  }

  const getTemplateStyles = () => {
    switch (templateId) {
      case "modern-slides":
        return {
          container: "bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200",
          header:
            "bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-lg px-4 py-2 text-center font-semibold",
          content: "bg-white/80 backdrop-blur-sm rounded-lg p-6 min-h-[200px]",
          bullet: "w-3 h-3 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full",
          text: "border-b-2 border-amber-400 pb-1",
        }
      case "minimal-clean":
        return {
          container: "bg-gray-50 border border-gray-200",
          header: "text-2xl font-light text-gray-800 text-center pb-2 border-b border-gray-300",
          content: "bg-white rounded p-6 min-h-[200px]",
          bullet: "w-2 h-2 bg-blue-500 rounded-full",
          text: "text-gray-700",
        }
      case "corporate-blue":
        return {
          container: "bg-gradient-to-br from-blue-900 to-blue-700 text-white border-2 border-blue-800",
          header: "text-2xl font-bold text-center text-white mb-4",
          content: "bg-white/95 text-gray-800 rounded-lg p-6 min-h-[200px]",
          bullet: "w-3 h-3 bg-blue-600 rounded-full",
          text: "text-gray-800",
        }
      default:
        return {
          container: "bg-white border border-gray-200",
          header: "text-xl font-semibold text-center text-gray-800",
          content: "p-6 min-h-[200px]",
          bullet: "w-2 h-2 bg-gray-400 rounded-full",
          text: "text-gray-700",
        }
    }
  }

  const styles = getTemplateStyles()
  const currentSlideData = slides[currentSlide]

  if (!currentSlideData) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground text-center">No slides to preview</p>
        </CardContent>
      </Card>
    )
  }

  // Check if the slide should be treated as a title slide
  const hasBulletPoints = currentSlideData.bulletPoints && currentSlideData.bulletPoints.some((point) => point.trim() !== "")
  const isTitleSlide = currentSlide === 0 && !hasBulletPoints

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Live Preview</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{templateName}</Badge>
            <Button variant="ghost" size="sm" onClick={() => setIsAutoPlay(!isAutoPlay)} className="text-xs">
              {isAutoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Preview Container */}
        <div
          className={`rounded-lg p-4 transition-all duration-300 ${styles.container} ${
            isTitleSlide ? "flex flex-col items-center justify-center min-h-[300px]" : ""
          }`}
        >
          <div className={`mb-4 ${styles.header} ${isTitleSlide ? "text-3xl mb-0" : ""}`}>
            {currentSlideData.title || "Untitled Slide"}
          </div>

          {hasBulletPoints && (
            <div className={styles.content}>
              <div className="space-y-3">
                {currentSlideData.bulletPoints.map((point, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className={`mt-2 flex-shrink-0 ${styles.bullet}`} />
                    <span className={`flex-1 ${styles.text}`}>{point || `Bullet point ${index + 1}`}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={prevSlide} disabled={slides.length <= 1}>
            <ChevronLeft className="w-4 h-4 mr-1" />
            Previous
          </Button>

          <div className="flex items-center gap-2">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className={`w-2 h-2 rounded-full transition-colors ${
                  index === currentSlide ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={nextSlide} disabled={slides.length <= 1}>
            Next
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>

        <div className="text-center text-sm text-muted-foreground">
          Slide {currentSlide + 1} of {slides.length}
        </div>
      </CardContent>
    </Card>
  )
}