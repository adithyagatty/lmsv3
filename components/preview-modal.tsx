"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { X, Plus, Trash2 } from "lucide-react"

// Re-using the interfaces from the main component
interface SlideContent {
  title: string
  bulletPoints: string[]
  narratorNotes: string[]
  imageUrl?: string
}

interface PreviewModalProps {
  isOpen: boolean
  onClose: () => void
  moduleTitle: string
  slides: SlideContent[]
  templateId: string
  onSlidesChange: (newSlides: SlideContent[]) => void
}

export function PreviewModal({
  isOpen,
  onClose,
  moduleTitle,
  slides,
  templateId,
  onSlidesChange,
}: PreviewModalProps) {
  if (!isOpen) {
    return null
  }

  // This style-fetching logic is borrowed from the LivePreview component
  // to ensure visual consistency.
  const getTemplateStyles = () => {
    switch (templateId) {
      case "modern-slides":
        return { container: "bg-gradient-to-br from-blue-50 to-cyan-50", header: "bg-gradient-to-r from-cyan-600 to-blue-600 text-white", bullet: "bg-gradient-to-r from-cyan-500 to-blue-500", text: "border-b-2 border-amber-400" };
      case "minimal-clean":
        return { container: "bg-gray-50 border border-gray-200", header: "text-2xl font-light text-gray-800 border-b border-gray-300", bullet: "bg-blue-500", text: "text-gray-700" };
      case "corporate-blue":
        return { container: "bg-gradient-to-br from-blue-900 to-blue-700 text-white", header: "text-2xl font-bold text-white", bullet: "bg-blue-600", text: "text-gray-800" };
      default:
        return { container: "bg-white border border-gray-200", header: "text-xl font-semibold text-gray-800", bullet: "bg-gray-400", text: "text-gray-700" };
    }
  }
  const styles = getTemplateStyles();

  const handlePointChange = (slideIndex: number, pointIndex: number, value: string) => {
    const newSlides = slides.map((slide, sIndex) => {
      if (sIndex === slideIndex) {
        const newBulletPoints = slide.bulletPoints.map((point, pIndex) => (pIndex === pointIndex ? value : point));
        return { ...slide, bulletPoints: newBulletPoints };
      }
      return slide;
    });
    onSlidesChange(newSlides);
  };

  const handleAddPoint = (slideIndex: number) => {
    const newSlides = slides.map((slide, sIndex) => {
      if (sIndex === slideIndex) {
        return { ...slide, bulletPoints: [...slide.bulletPoints, ""] };
      }
      return slide;
    });
    onSlidesChange(newSlides);
  };

  const handleRemovePoint = (slideIndex: number, pointIndex: number) => {
    const newSlides = slides.map((slide, sIndex) => {
      if (sIndex === slideIndex) {
        const newBulletPoints = slide.bulletPoints.filter((_, pIndex) => pIndex !== pointIndex);
        return { ...slide, bulletPoints: newBulletPoints };
      }
      return slide;
    });
    onSlidesChange(newSlides);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm">
      <div className="relative w-full h-full max-w-6xl p-4">
        <Button onClick={onClose} variant="destructive" size="sm" className="absolute top-6 right-6 z-10">
          <X className="w-4 h-4 mr-1" />
          Close Editor
        </Button>
        <Card className="w-full h-full overflow-y-auto">
          <CardContent className={`p-8 space-y-8 ${styles.container}`}>
            <h1 className={`text-4xl font-bold text-center mb-8 p-4 rounded-lg ${styles.header}`}>{moduleTitle}</h1>
            {slides.map((slide, slideIndex) => (
              <div key={slideIndex} className="p-6 bg-white/80 backdrop-blur-sm rounded-lg shadow-md">
                <h2 className="text-2xl font-semibold text-gray-800 mb-4">{slide.title}</h2>
                <div className="space-y-3">
                  {slide.bulletPoints.map((point, pointIndex) => (
                    <div key={pointIndex} className="flex items-center gap-3 group">
                      <div className={`mt-2 flex-shrink-0 w-3 h-3 rounded-full ${styles.bullet}`} />
                      <Input
                        value={point}
                        onChange={(e) => handlePointChange(slideIndex, pointIndex, e.target.value)}
                        className={`flex-1 text-base p-2 border-transparent hover:border-gray-300 focus:border-primary ${styles.text}`}
                        placeholder="Enter bullet point text..."
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-500"
                        onClick={() => handleRemovePoint(slideIndex, pointIndex)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 text-primary"
                    onClick={() => handleAddPoint(slideIndex)}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Add Bullet Point
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}