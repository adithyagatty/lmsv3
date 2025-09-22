"use client";

import type React from "react";
import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  Eye,
  Plus,
  Upload,
  GripVertical,
  Save,
  AlertCircle,
  Sparkles,
  Download,
  Monitor,
  X,
  Mic,
  Play,
  Pause,
  Volume2,
  ImageIcon,
  Trash2,
  FileSliders,
  Image as ImageIconBulk, // Use an alias to avoid naming conflicts
} from "lucide-react";
import { LivePreview } from "./live-preview";
import {
  PPTProcessingService,
  type PPTProcessingResult,
} from "@/lib/ppt-service";

interface Template {
  id: string;
  name: string;
  description: string;
  preview: string;
}

// --- MODIFICATION START ---
// Updated BulletPoint interface to include an optional imageUrl
interface BulletPoint {
  text: string;
  imageUrl?: string;
}

interface SlideContent {
  title: string;
  bulletPoints: BulletPoint[]; // Now an array of BulletPoint objects
  narratorNotes: string[];
  imageUrl?: string; // This can remain as a general slide background/image
}
// --- MODIFICATION END ---

interface GeneratedImage {
  id: string;
  prompt: string;
  url: string;
  timestamp: number;
}

interface GenerationResult {
  enhancedSlides: SlideContent[];
  suggestions: string;
  originalSlides: SlideContent[];
}

const voiceOptions = [
  {
    id: "en-US-Chirp3-HD-Alnilam",
    name: "Achernar (Male, US)",
    description: "Professional male voice with clear pronunciation",
  },
  {
    id: "en-US-Chirp3-HD-Achernar",
    name: "Alnilam (Female, US)",
    description: "Professional female voice with warm tone",
  },
  {
    id: "en-IN-Chirp3-HD-Erinome",
    name: "Erinome (Female, India)",
    description: "Clear female voice with an Indian accent",
  },
  {
    id: "en-IN-Chirp3-HD-Sadachbia",
    name: "Sadachbia (Male, India)",
    description: "Clear male voice with an Indian accent",
  },
];

const templates: Template[] = [
  {
    id: "modern-slides",
    name: "Modern Slides",
    description: "Clean, modern design with gradients and animations",
    preview: "/modern-slide-template-with-gradients.jpg",
  },
  {
    id: "minimal-clean",
    name: "Minimal Clean",
    description: "Simple, clean layout focused on content",
    preview: "/minimal-clean-slide-template.jpg",
  },
  {
    id: "corporate-blue",
    name: "Corporate Blue",
    description: "Professional blue theme for business content",
    preview: "/corporate-blue-slide-template.jpg",
  },
  {
    id: "lms-v1",
    name: "LMS v1",
    description:
      "Modern educational design with cyan gradients and interactive elements",
    preview: "/lms-v1-template-preview.jpg",
  },
  {
    id: "bank-template",
    name: "Bank Template",
    description:
      "Professional banking presentation with Karnataka Bank styling and animations",
    preview: "/bank-template-preview.jpg",
  },
  {
    id: "lms-v2",
    name: "LMS v2 - Responsive",
    description:
      "Clean, responsive design with proper content layout and no overlap issues",
    preview: "/lms-v2-template-preview.jpg",
  },
  {
    id: "template-two",
    name: "Template Two - Sketchy",
    description: "A creative, sketchy, and modern design for engaging content.",
    preview: "/template-two-preview.jpg", // You'll need to create a preview image
  },
  {
    id: "template-three",
    name: "Template Three - Blue",
    description: "A clean, modern, and professional blue theme with a progress bar.",
    preview: "/template-three-preview.jpg", // You'll need to create a preview image for this
  },
];

export function LMSModuleCreator() {
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(
    null
  );
  // --- MODIFICATION START ---
  // Updated initial state to match the new BulletPoint structure
  const [slides, setSlides] = useState<SlideContent[]>([
    { title: "", bulletPoints: [{ text: "" }], narratorNotes: [""] },
  ]);
  // --- MODIFICATION END ---
  const [currentSlide, setCurrentSlide] = useState(0);
  const [moduleTitle, setModuleTitle] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  const [isEnhancing, setIsEnhancing] = useState<{ [key: string]: boolean }>(
    {}
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [savedStatus, setSavedStatus] = useState<
    "saved" | "unsaved" | "saving"
  >("unsaved");
  const [generationResult, setGenerationResult] =
    useState<GenerationResult | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [generatedHTML, setGeneratedHTML] = useState<string | null>(null);
  const [generatedFilename, setGeneratedFilename] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isProcessingPPT, setIsProcessingPPT] = useState(false);
  const [pptResult, setPptResult] = useState<PPTProcessingResult | null>(null);
  const [showPPTUpload, setShowPPTUpload] = useState(false);
  const pptInputRef = useRef<HTMLInputElement>(null);

  const [showPPTExtractor, setShowPPTExtractor] = useState(false);
  const [extractedSlides, setExtractedSlides] = useState<any[]>([]);
  const [formattedSlides, setFormattedSlides] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"raw" | "formatted">("raw");
  const [apiKey, setApiKey] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);

  const [isGeneratingVoice, setIsGeneratingVoice] = useState<{
    [key: number]: boolean;
  }>({});
  const [audioUrls, setAudioUrls] = useState<{ [key: number]: string }>({});
  const [isPlaying, setIsPlaying] = useState<{ [key: number]: boolean }>({});
  const audioRefs = useRef<{ [key: number]: HTMLAudioElement }>({});
  const [selectedVoice, setSelectedVoice] = useState(
    "en-US-Chirp3-HD-Achernar"
  );

  // Image generation state
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isGeneratingAllImages, setIsGeneratingAllImages] = useState(false); // State for batch image generation
  const [imagePrompt, setImagePrompt] = useState("");
  const [showImagePanel, setShowImagePanel] = useState(false);

  // --- MODIFICATION START ---
  // State to track which bullet point is being targeted for an image
  const [imageTarget, setImageTarget] = useState<{
    slideIndex: number;
    pointIndex: number;
  } | null>(null);
  // --- MODIFICATION END ---

  const [isGeneratingBulletImages, setIsGeneratingBulletImages] = useState<{
    [slideIndex: number]: boolean;
  }>({});

  const [narratorAudioData, setNarratorAudioData] = useState<{
    [slideIndex: number]: { [noteIndex: number]: string };
  }>({});

  const validateForm = (): string[] => {
    const newErrors: string[] = [];

    if (!moduleTitle.trim()) {
      newErrors.push("Module title is required");
    }

    if (!selectedTemplate) {
      newErrors.push("Please select a template");
    }

    if (slides.some((slide) => !slide.title.trim())) {
      newErrors.push("All slides must have titles");
    }

    // --- MODIFICATION START ---
    // Updated validation to check the `text` property of each bullet point object
    if (
      slides
        .slice(1)
        .some((slide) =>
          slide.bulletPoints.every((point) => !point.text.trim())
        )
    ) {
      newErrors.push(
        "Each slide (except the first) must have at least one bullet point"
      );
    }
    // --- MODIFICATION END ---

    return newErrors;
  };

  const canShowPreview = (): boolean => {
    // --- MODIFICATION START ---
    // Updated preview check to access the `text` property
    return !!(
      moduleTitle.trim() &&
      selectedTemplate &&
      slides.length > 0 &&
      slides.some(
        (slide) =>
          slide.title.trim() &&
          slide.bulletPoints.some((point) => point.text.trim())
      )
    );
    // --- MODIFICATION END ---
  };

  const enhanceContent = async (
    content: string,
    type: "title" | "bullet-point",
    slideIndex?: number,
    pointIndex?: number
  ) => {
    const key = `${type}-${slideIndex}-${pointIndex}`;
    setIsEnhancing((prev) => ({ ...prev, [key]: true }));

    try {
      const response = await fetch("/api/enhance-content", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content,
          type,
          context: moduleTitle,
        }),
      });

      const result = await response.json();

      if (result.success) {
        if (type === "title" && slideIndex !== undefined) {
          updateSlideTitle(slideIndex, result.enhancedContent);
        } else if (
          type === "bullet-point" &&
          slideIndex !== undefined &&
          pointIndex !== undefined
        ) {
          // --- MODIFICATION START ---
          // Updated to pass the full bullet point object to the update function
          updateBulletPoint(slideIndex, pointIndex, result.enhancedContent);
          // --- MODIFICATION END ---
        }
      } else {
        setErrors([result.error || "Failed to enhance content"]);
      }
    } catch (error) {
      setErrors(["Failed to enhance content. Please try again."]);
    } finally {
      setIsEnhancing((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const lines = content.split("\n").filter((line) => line.trim());
        const newSlides: SlideContent[] = [];
        let currentSlideData: SlideContent = {
          title: "",
          bulletPoints: [], // Initialize with empty array
          narratorNotes: [""],
        };

        lines.forEach((line) => {
          const trimmedLine = line.trim();
          if (trimmedLine.startsWith("#") || trimmedLine.startsWith("Title:")) {
            if (
              currentSlideData.title ||
              currentSlideData.bulletPoints.length > 0
            ) {
              newSlides.push(currentSlideData);
            }
            currentSlideData = {
              title: trimmedLine.replace(/^#+\s*|^Title:\s*/i, ""),
              bulletPoints: [],
              narratorNotes: [""],
            };
          } else if (
            trimmedLine.startsWith("-") ||
            trimmedLine.startsWith("•")
          ) {
            // --- MODIFICATION START ---
            // Push a BulletPoint object instead of a string
            currentSlideData.bulletPoints.push({
              text: trimmedLine.replace(/^[-•]\s*/, ""),
            });
            // --- MODIFICATION END ---
          } else {
            currentSlideData.narratorNotes[0] += `${trimmedLine}\n`;
          }
        });

        if (
          currentSlideData.title ||
          currentSlideData.bulletPoints.length > 0
        ) {
          newSlides.push(currentSlideData);
        }

        if (newSlides.length > 0) {
          setSlides(newSlides);
          setCurrentSlide(0);
          setSavedStatus("unsaved");
          regenerateHTML(newSlides);
        }
      } catch (error) {
        setErrors(["Failed to parse uploaded file. Please check the format."]);
      }
    };
    reader.readAsText(file);
  };

  const handlePPTUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pptx")) {
      setErrors(["Please upload a PowerPoint (.pptx) file"]);
      return;
    }

    setIsProcessingPPT(true);
    setErrors([]);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("apiKey", apiKey);

      const response = await fetch("/api/process-ppt", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to process PowerPoint file");
      }

      setExtractedSlides(result.rawContent || []);
      setFormattedSlides(result.formattedContent || []);

      const lmsSlides = (
        result.formattedContent && result.formattedContent.length > 0
          ? result.formattedContent
          : result.rawContent
      ).map((slide: any, index: number) => {
        // --- MODIFICATION START ---
        // Map bullet points to the new object structure
        const bulletPoints = (
          result.formattedContent && result.formattedContent.length > 0
            ? slide.content
                .split("\n")
                .slice(1)
                .filter((line: string) => line.trim())
            : slide.content
                .split("\n")
                .slice(1)
                .filter((line: string) => line.trim())
        ).map((text: string) => ({ text }));

        return {
          title: slide.content.split("\n")[0] || `Slide ${index + 1}`,
          bulletPoints:
            bulletPoints.length > 0
              ? bulletPoints
              : [{ text: "Content extracted from slide" }],
          narratorNotes: slide.notes
            ? slide.notes.split("\n").filter((line: string) => line.trim())
            : ["This slide covers important information about the topic."],
          imageUrl: undefined,
        };
        // --- MODIFICATION END ---
      });

      setModuleTitle(`Learning Module from ${file.name}`);
      setSlides(lmsSlides);
      setCurrentSlide(0);
      setSavedStatus("unsaved");
      setShowSuggestions(true);

      setErrors([]);
      regenerateHTML(lmsSlides);
    } catch (error) {
      console.error("PPT processing error:", error);
      setErrors([
        error instanceof Error
          ? error.message
          : "Failed to process PowerPoint file",
      ]);
    } finally {
      setIsExtracting(false);
      setIsProcessingPPT(false);
      if (pptInputRef.current) {
        pptInputRef.current.value = "";
      }
    }
  };

  const generateImagesForPPTSlides = async (result: PPTProcessingResult) => {
    try {
      const generatedImages =
        await PPTProcessingService.generateImagesForSlides(
          result.slides,
          (slideIndex, imageUrl) => {
            // Update slide with generated image
            setSlides((prevSlides) => {
              const newSlides = [...prevSlides];
              if (newSlides[slideIndex]) {
                newSlides[slideIndex].imageUrl = imageUrl;
              }
              return newSlides;
            });
          }
        );

      if (generatedImages.length > 0) {
        // Regenerate HTML with images
        regenerateHTML(slides);
      }
    } catch (error) {
      console.error("Error generating images for PPT slides:", error);
    }
  };

  const autoSave = () => {
    setSavedStatus("saving");
    setTimeout(() => {
      setSavedStatus("saved");
      setTimeout(() => setSavedStatus("unsaved"), 3000);
    }, 1000);
  };

  const addSlide = () => {
    // --- MODIFICATION START ---
    const newSlide: SlideContent = {
      title: "",
      bulletPoints: [{ text: "" }],
      narratorNotes: [""],
    };
    setSlides([...slides, newSlide]);
    setSavedStatus("unsaved");
    regenerateHTML([...slides, newSlide]);
    // --- MODIFICATION END ---
  };

  const removeSlide = (index: number) => {
    if (slides.length > 1) {
      const newSlides = slides.filter((_, i) => i !== index);
      setSlides(newSlides);
      if (currentSlide >= newSlides.length) {
        setCurrentSlide(newSlides.length - 1);
      }
      setSavedStatus("unsaved");
      regenerateHTML(newSlides);
    }
  };

  const updateSlideTitle = (index: number, title: string) => {
    const newSlides = [...slides];
    newSlides[index].title = title;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  // --- MODIFICATION START ---
  // Updated function to handle the new bullet point object structure
  const updateBulletPoint = (
    slideIndex: number,
    pointIndex: number,
    text: string
  ) => {
    const newSlides = [...slides];
    newSlides[slideIndex].bulletPoints[pointIndex].text = text;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  const addBulletPoint = (slideIndex: number) => {
    const newSlides = [...slides];
    newSlides[slideIndex].bulletPoints.push({ text: "" }); // Add a new BulletPoint object
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };
  // --- MODIFICATION END ---

  const removeBulletPoint = (slideIndex: number, pointIndex: number) => {
    const newSlides = [...slides];
    if (newSlides[slideIndex].bulletPoints.length > 1) {
      newSlides[slideIndex].bulletPoints.splice(pointIndex, 1);
      setSlides(newSlides);
      setSavedStatus("unsaved");
      regenerateHTML(newSlides);
    }
  };

  const generateModule = async () => {
    const validationErrors = validateForm();
    setErrors(validationErrors);

    if (validationErrors.length > 0) {
      return;
    }

    setIsGenerating(true);
    setGenerationResult(null);
    setGeneratedHTML(null);

    try {
      // --- MODIFICATION START ---
      // Prepare slides data for the API, ensuring bulletPoints are just text for the AI
      const slidesForApi = slides.map((slide) => ({
        ...slide,
        bulletPoints: slide.bulletPoints.map((p) => p.text),
      }));
      // --- MODIFICATION END ---

      const enhanceResponse = await fetch("/api/generate-module", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          moduleTitle,
          slides: slidesForApi, // Send the text-only version
          templateId: selectedTemplate?.id,
        }),
      });

      const enhanceResult = await enhanceResponse.json();

      if (enhanceResult.success) {
        // --- MODIFICATION START ---
        // Map the enhanced bullet point strings back to the object structure, preserving existing images
        const newEnhancedSlides = enhanceResult.enhancedSlides.map(
          (slide: any, slideIndex: number) => ({
            ...slide,
            bulletPoints: slide.bulletPoints.map(
              (text: string, pointIndex: number) => ({
                text,
                imageUrl:
                  slides[slideIndex]?.bulletPoints[pointIndex]?.imageUrl ||
                  undefined,
              })
            ),
          })
        );

        setGenerationResult({
          ...enhanceResult,
          enhancedSlides: newEnhancedSlides,
        });
        setSlides(newEnhancedSlides);
        // --- MODIFICATION END ---
        setShowSuggestions(true);
        setSavedStatus("unsaved");

        const htmlResponse = await fetch("/api/generate-html", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            moduleTitle,
            slides: newEnhancedSlides, // Send the fully structured slides
            templateId: selectedTemplate?.id,
            audioUrls: audioUrls,
            narratorAudioData: narratorAudioData,
          }),
        });

        const htmlResult = await htmlResponse.json();

        if (htmlResult.success) {
          setGeneratedHTML(htmlResult.html);
          setGeneratedFilename(htmlResult.filename);
        } else {
          setErrors([htmlResult.error || "Failed to generate HTML"]);
        }
      } else {
        setErrors([enhanceResult.error || "Failed to enhance content"]);
      }
    } catch (error) {
      setErrors(["Failed to generate module. Please try again."]);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadHTML = () => {
    if (!generatedHTML) return;

    const blob = new Blob([generatedHTML], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = generatedFilename || "lms_module.html";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const moveSlide = (fromIndex: number, toIndex: number) => {
    const newSlides = [...slides];
    const [movedSlide] = newSlides.splice(fromIndex, 1);
    newSlides.splice(toIndex, 0, movedSlide);
    setSlides(newSlides);
    setCurrentSlide(toIndex);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  const updateNarratorNotes = (
    slideIndex: number,
    noteIndex: number,
    note: string
  ) => {
    const newSlides = [...slides];
    if (!newSlides[slideIndex].narratorNotes) {
      newSlides[slideIndex].narratorNotes = [];
    }
    newSlides[slideIndex].narratorNotes[noteIndex] = note;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  const addNarratorNote = (slideIndex: number) => {
    const newSlides = [...slides];
    if (!newSlides[slideIndex].narratorNotes) {
      newSlides[slideIndex].narratorNotes = [];
    }
    newSlides[slideIndex].narratorNotes.push("");
    setSlides(newSlides);
    setSavedStatus("unsaved");
  };

  const removeNarratorNote = (slideIndex: number, noteIndex: number) => {
    const newSlides = [...slides];
    newSlides[slideIndex].narratorNotes.splice(noteIndex, 1);
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  const generateVoice = async (slideIndex: number) => {
    const slide = slides[slideIndex];

    const narratorNotes = slide.narratorNotes.filter(
      (note) => note && note.trim()
    );

    if (narratorNotes.length === 0) {
      setErrors(["Please add narrator notes before generating voice"]);
      return;
    }

    setIsGeneratingVoice((prev) => ({ ...prev, [slideIndex]: true }));

    const timeoutId = setTimeout(() => {
      setIsGeneratingVoice((prev) => ({ ...prev, [slideIndex]: false }));
      setErrors([
        "Voice generation timed out. Please try again with shorter text.",
      ]);
    }, 60000); // 60 second timeout

    try {
      const response = await fetch("/api/generate-voice-multiple", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          narratorNotes: narratorNotes,
          slideIndex,
          voice: selectedVoice,
        }),
      });

      clearTimeout(timeoutId);

      const result = await response.json();

      if (result.success && result.audioFiles) {
        const slideAudioData: { [noteIndex: number]: string } = {};

        result.audioFiles.forEach((audioFile: any) => {
          if (audioFile && audioFile.audioUrl) {
            slideAudioData[audioFile.index] = audioFile.audioUrl;
          }
        });

        setNarratorAudioData((prev) => ({
          ...prev,
          [slideIndex]: slideAudioData,
        }));

        const combinedAudioUrl = result.audioFiles[0]?.audioUrl || "";
        setAudioUrls((prev) => ({ ...prev, [slideIndex]: combinedAudioUrl }));

        if (combinedAudioUrl) {
          const audio = new Audio(combinedAudioUrl);
          audioRefs.current[slideIndex] = audio;

          audio.onerror = () => {
            console.log("[v0] Audio failed to load for slide", slideIndex);
            setErrors(["Audio failed to load. Please try generating again."]);
          };

          audio.onloadeddata = () => {
            console.log("[v0] Audio loaded successfully for slide", slideIndex);
          };

          audio.onended = () => {
            setIsPlaying((prev) => ({ ...prev, [slideIndex]: false }));
          };
        }

        setErrors([]);
      } else {
        setErrors([result.error || "Failed to generate voice"]);
      }
    } catch (error) {
      clearTimeout(timeoutId);
      console.log("[v0] Voice generation error:", error);
      setErrors(["Failed to generate voice. Please try again."]);
    } finally {
      setIsGeneratingVoice((prev) => ({ ...prev, [slideIndex]: false }));
    }
  };

  const toggleAudio = (slideIndex: number) => {
    const audio = audioRefs.current[slideIndex];
    if (!audio) {
      console.log("[v0] No audio found for slide", slideIndex);
      return;
    }

    if (audio.readyState < 2) {
      console.log("[v0] Audio not ready yet for slide", slideIndex);
      setErrors(["Audio is still loading. Please wait a moment."]);
      return;
    }

    if (isPlaying[slideIndex]) {
      audio.pause();
      setIsPlaying((prev) => ({ ...prev, [slideIndex]: false }));
    } else {
      Object.values(audioRefs.current).forEach((otherAudio, index) => {
        if (otherAudio && index !== slideIndex) {
          otherAudio.pause();
        }
      });
      setIsPlaying({}); // Reset all playing states

      audio
        .play()
        .then(() => {
          setIsPlaying((prev) => ({ ...prev, [slideIndex]: true }));
          console.log("[v0] Audio started playing for slide", slideIndex);
        })
        .catch((error) => {
          console.log("[v0] Audio play failed:", error);
          setErrors(["Failed to play audio. Please try again."]);
        });
    }
  };

  const generateImage = async () => {
    if (!imagePrompt.trim()) {
      setErrors(["Please enter an image prompt"]);
      return;
    }

    setIsGeneratingImage(true);

    try {
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: imagePrompt,
        }),
      });

      const result = await response.json();

      if (result.success) {
        const newImage: GeneratedImage = {
          id: `img_${Date.now()}`,
          prompt: result.prompt,
          url: result.imageUrl,
          timestamp: result.timestamp,
        };

        setGeneratedImages((prev) => [newImage, ...prev]);
        setImagePrompt("");
        setErrors([]);
        if (generatedHTML) {
          // --- MODIFICATION START ---
          // No need to pass image URL here anymore as it's handled by bullet points
          regenerateHTML(slides);
          // --- MODIFICATION END ---
        }
      } else {
        setErrors([result.error || "Failed to generate image"]);
      }
    } catch (error) {
      setErrors(["Failed to generate image. Please try again."]);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleGenerateAllImages = async () => {
    if (slides.length === 0) {
      setErrors(["Please add at least one slide."]);
      return;
    }

    setIsGeneratingAllImages(true);
    setErrors([]);

    try {
      const response = await fetch("/api/generate-images-for-slides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slides }),
      });

      if (!response.ok) {
        const errorResult = await response.json();
        throw new Error(errorResult.error || "Server error");
      }

      const result = await response.json();

      if (result.success) {
        setSlides(result.updatedSlides);
        setSavedStatus("unsaved");
        regenerateHTML(result.updatedSlides);
      } else {
        setErrors([result.error || "Failed to generate images"]);
      }
    } catch (error) {
      console.error("Error generating all images:", error);
      setErrors([
        error instanceof Error ? error.message : "An unknown error occurred",
      ]);
    } finally {
      setIsGeneratingAllImages(false);
    }
  };

  const handleGenerateBulletImages = async (slideIndex: number) => {
    setIsGeneratingBulletImages((prev) => ({ ...prev, [slideIndex]: true }));
    setErrors([]);

    const currentSlideData = slides[slideIndex];
    const bulletTexts = currentSlideData.bulletPoints
      .map((p) => p.text)
      .filter((t) => t.trim() !== "");

    if (bulletTexts.length === 0) {
      setErrors(["This slide has no bullet points to generate images for."]);
      setIsGeneratingBulletImages((prev) => ({ ...prev, [slideIndex]: false }));
      return;
    }

    try {
      const response = await fetch("/api/generate-images-for-bullets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: currentSlideData.title,
          bulletPoints: bulletTexts,
        }),
      });

      if (!response.ok) {
        const errorResult = await response.json();
        throw new Error(
          errorResult.error || "Server failed to generate images."
        );
      }

      const result = await response.json();

      if (result.success && result.imageUrls) {
        const newSlides = [...slides];
        let urlIndex = 0;

        newSlides[slideIndex].bulletPoints = newSlides[
          slideIndex
        ].bulletPoints.map((point) => {
          if (point.text.trim() !== "") {
            const newImageUrl = result.imageUrls[urlIndex];
            urlIndex++;
            if (newImageUrl) {
              return { ...point, imageUrl: newImageUrl };
            }
          }
          return point;
        });

        setSlides(newSlides);
        setSavedStatus("unsaved");
        regenerateHTML(newSlides);
      } else {
        setErrors([
          result.error || "Failed to generate images for bullet points.",
        ]);
      }
    } catch (error) {
      console.error("Error in handleGenerateBulletImages:", error);
      setErrors([
        error instanceof Error
          ? error.message
          : "An unknown error occurred during image generation.",
      ]);
    } finally {
      setIsGeneratingBulletImages((prev) => ({ ...prev, [slideIndex]: false }));
    }
  };

  const deleteGeneratedImage = (imageId: string) => {
    setGeneratedImages((prev) => prev.filter((img) => img.id !== imageId));

    const imageToDelete = generatedImages.find((img) => img.id === imageId);
    if (!imageToDelete) return;

    // Remove the image from any slide or bullet point that uses it
    const newSlides = slides.map((slide) => {
      const newBulletPoints = slide.bulletPoints.map((point) => {
        if (point.imageUrl === imageToDelete.url) {
          return { ...point, imageUrl: undefined };
        }
        return point;
      });

      const newImageUrl =
        slide.imageUrl === imageToDelete.url ? undefined : slide.imageUrl;

      return { ...slide, bulletPoints: newBulletPoints, imageUrl: newImageUrl };
    });

    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  // --- MODIFICATION START ---
  // Updated function to add image to a specific bullet point
  const addImageToBulletPoint = (
    imageUrl: string,
    slideIndex: number,
    pointIndex: number
  ) => {
    const newSlides = [...slides];
    newSlides[slideIndex].bulletPoints[pointIndex].imageUrl = imageUrl;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
    setImageTarget(null); // Reset target after adding
  };

  // New function to handle adding an image from the generator
  const handleAddImageFromGenerator = (imageUrl: string) => {
    if (imageTarget) {
      addImageToBulletPoint(
        imageUrl,
        imageTarget.slideIndex,
        imageTarget.pointIndex
      );
    } else {
      // Fallback to adding to the main slide image if no bullet is targeted
      addImageToSlide(imageUrl, currentSlide);
    }
  };
  // --- MODIFICATION END ---

  const addImageToSlide = (imageUrl: string, slideIndex: number) => {
    const newSlides = [...slides];
    newSlides[slideIndex].imageUrl = imageUrl;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    if (generatedHTML) {
      regenerateHTML(newSlides);
    }
  };

  const removeImageFromSlide = (slideIndex: number) => {
    const newSlides = [...slides];
    newSlides[slideIndex].imageUrl = undefined;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };

  // --- MODIFICATION START ---
  // New function to remove an image from a specific bullet point
  const removeImageFromBulletPoint = (
    slideIndex: number,
    pointIndex: number
  ) => {
    const newSlides = [...slides];
    newSlides[slideIndex].bulletPoints[pointIndex].imageUrl = undefined;
    setSlides(newSlides);
    setSavedStatus("unsaved");
    regenerateHTML(newSlides);
  };
  // --- MODIFICATION END ---

  const regenerateHTML = async (updatedSlides: SlideContent[]) => {
    if (!moduleTitle.trim() || !selectedTemplate) return;

    try {
      const htmlResponse = await fetch("/api/generate-html", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          moduleTitle,
          slides: updatedSlides,
          templateId: selectedTemplate?.id,
          audioUrls: audioUrls,
          narratorAudioData: narratorAudioData,
        }),
      });

      const htmlResult = await htmlResponse.json();

      if (htmlResult.success) {
        setGeneratedHTML(htmlResult.html);
        setGeneratedFilename(htmlResult.filename);
      } else {
        console.error("Failed to regenerate HTML:", htmlResult.error);
      }
    } catch (error) {
      console.error("Failed to regenerate HTML:", error);
    }
  };

  return (
    <div className="flex h-screen bg-background">
      <div className="w-80 bg-sidebar border-r border-sidebar-border p-6 overflow-y-auto">
        {/* Left Sidebar Content (Templates, PPT Extractor, etc.) - No changes here */}
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-sidebar-foreground mb-2">
            Select Template
          </h2>
          <p className="text-sm text-sidebar-foreground/70">
            Choose a template for your LMS module
          </p>
        </div>

        <div className="space-y-4">
          {templates.map((template) => (
            <Card
              key={template.id}
              className={`cursor-pointer transition-all duration-200 hover:shadow-md ${
                selectedTemplate?.id === template.id
                  ? "ring-2 ring-primary bg-primary/5"
                  : "hover:bg-sidebar-accent/50"
              }`}
              onClick={() => setSelectedTemplate(template)}
            >
              <CardContent className="p-4">
                <div className="aspect-[4/3] bg-muted rounded-lg mb-3 overflow-hidden">
                  <img
                    src={template.preview || "/placeholder.svg"}
                    alt={template.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="font-medium text-card-foreground mb-1">
                  {template.name}
                </h3>
                <p className="text-xs text-card-foreground/70">
                  {template.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Separator className="my-6" />

        <div className="border border-sidebar-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-sidebar-foreground flex items-center gap-2">
              <FileSliders className="w-4 h-4" />
              PPTX Slide & Notes Extractor
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowPPTExtractor(!showPPTExtractor)}
            >
              {showPPTExtractor ? (
                <X className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </Button>
          </div>

          {showPPTExtractor && (
            <div className="space-y-4">
              <div className="bg-white p-6 rounded-lg border-2 border-dashed border-primary/30 text-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => pptInputRef.current?.click()}
                  className="w-full mb-3"
                  disabled={isExtracting}
                >
                  {isExtracting ? (
                    <>
                      <div className="w-4 h-4 mr-2 animate-spin rounded-full border border-current border-t-transparent" />
                      Processing PowerPoint file...
                    </>
                  ) : (
                    <>
                      <FileSliders className="w-4 h-4 mr-2" />
                      Select a PowerPoint (.pptx) file
                    </>
                  )}
                </Button>

                <input
                  ref={pptInputRef}
                  type="file"
                  accept=".pptx"
                  onChange={handlePPTUpload}
                  className="hidden"
                />

                <div className="mt-4">
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Enter your Gemini API Key (optional - for AI formatting)"
                    className="w-full px-3 py-2 text-sm border border-sidebar-border rounded-md focus:border-primary focus:outline-none"
                  />
                  <p className="text-xs text-sidebar-foreground/60 mt-1">
                    Get your free API key from{" "}
                    <a
                      href="https://makersuite.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      Google AI Studio
                    </a>
                  </p>
                </div>

                <p className="text-xs text-sidebar-foreground/70 mt-3">
                  Select a PowerPoint (.pptx) file to extract slide content and
                  speaker notes
                </p>
              </div>

              {extractedSlides.length > 0 && (
                <div className="border border-sidebar-border rounded-lg overflow-hidden">
                  <div className="flex bg-sidebar-accent/50">
                    <button
                      onClick={() => setActiveTab("raw")}
                      className={`flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === "raw"
                          ? "border-primary text-primary bg-sidebar-accent/30"
                          : "border-transparent text-sidebar-foreground/70 hover:bg-sidebar-accent/20"
                      }`}
                    >
                      Raw Content
                    </button>
                    <button
                      onClick={() => setActiveTab("formatted")}
                      className={`flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                        activeTab === "formatted"
                          ? "border-primary text-primary bg-sidebar-accent/30"
                          : "border-transparent text-sidebar-foreground/70 hover:bg-sidebar-accent/20"
                      }`}
                    >
                      AI Formatted
                    </button>
                  </div>

                  <div className="p-4 max-h-96 overflow-y-auto">
                    {activeTab === "raw" && (
                      <div className="space-y-4">
                        {extractedSlides.map((slide, index) => (
                          <div
                            key={index}
                            className="border-l-4 border-primary pl-4"
                          >
                            <h4 className="font-medium text-primary mb-2">
                              Slide {slide.number}
                            </h4>
                            <div className="space-y-2">
                              <div>
                                <h5 className="text-sm font-medium text-sidebar-foreground/80">
                                  Content:
                                </h5>
                                <pre className="text-xs bg-sidebar-accent/30 p-2 rounded border whitespace-pre-wrap">
                                  {slide.content || "(No content found)"}
                                </pre>
                              </div>
                              <div>
                                <h5 className="text-sm font-medium text-sidebar-foreground/80">
                                  Speaker Notes:
                                </h5>
                                <pre className="text-xs bg-sidebar-accent/30 p-2 rounded border whitespace-pre-wrap">
                                  {slide.notes || "(No speaker notes)"}
                                </pre>
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                          <strong className="text-green-700">
                            Extraction complete!
                          </strong>{" "}
                          Processed {extractedSlides.length} slides.
                        </div>
                      </div>
                    )}

                    {activeTab === "formatted" && (
                      <div className="space-y-4">
                        {apiKey ? (
                          formattedSlides.length > 0 ? (
                            <>
                              {formattedSlides.map((slide, index) => (
                                <div
                                  key={index}
                                  className="border-l-4 border-primary pl-4"
                                >
                                  <h4 className="font-medium text-primary mb-2">
                                    Slide {slide.number}
                                  </h4>
                                  <div className="space-y-2">
                                    <div>
                                      <h5 className="text-sm font-medium text-sidebar-foreground/80">
                                        Content:
                                      </h5>
                                      {slide.error ? (
                                        <div className="text-xs bg-red-50 border border-red-200 p-2 rounded">
                                          <div className="text-red-600 mb-1">
                                            ❌ AI formatting failed:{" "}
                                            {slide.error}
                                          </div>
                                          <pre className="text-xs bg-sidebar-accent/30 p-2 rounded border whitespace-pre-wrap">
                                            {slide.content}
                                          </pre>
                                        </div>
                                      ) : (
                                        <div
                                          className="text-xs bg-sidebar-accent/30 p-2 rounded border"
                                          dangerouslySetInnerHTML={{
                                            __html: slide.content,
                                          }}
                                        />
                                      )}
                                    </div>
                                    <div>
                                      <h5 className="text-sm font-medium text-sidebar-foreground/80">
                                        Speaker Notes:
                                      </h5>
                                      <pre className="text-xs bg-sidebar-accent/30 p-2 rounded border whitespace-pre-wrap">
                                        {slide.notes || "(No speaker notes)"}
                                      </pre>
                                    </div>
                                  </div>
                                </div>
                              ))}
                              <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                                <strong className="text-green-700">
                                  AI Formatting complete!
                                </strong>{" "}
                                Processed {formattedSlides.length} slides with
                                Gemini.
                              </div>
                            </>
                          ) : (
                            <div className="text-sm text-sidebar-foreground/70 text-center py-8">
                              <div className="animate-pulse">
                                🤖 Processing slides with AI formatting...
                              </div>
                            </div>
                          )
                        ) : (
                          <div className="text-sm text-sidebar-foreground/70 text-center py-8">
                            Enter your Gemini API key to see AI-formatted
                            content
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                <p className="text-xs text-sidebar-foreground/80 mb-2">
                  <strong>PPTX Extraction Features:</strong>
                </p>
                <ul className="text-xs text-sidebar-foreground/70 space-y-1">
                  <li>• Extracts slide content and speaker notes</li>
                  <li>• Displays raw extracted content</li>
                  <li>• Optional AI formatting with Gemini API</li>
                  <li>• Automatically creates LMS module structure</li>
                  <li>• Supports .pptx files only</li>
                </ul>
              </div>

              {pptResult && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <p className="text-sm text-green-700 font-medium mb-1">
                    PPT Processed Successfully!
                  </p>
                  <p className="text-xs text-green-600">
                    {pptResult.originalSlideCount} slides processed into{" "}
                    {pptResult.slides.length} learning modules
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <Separator className="my-6" />

        <div className="mb-6">
          <h3 className="text-sm font-medium text-sidebar-foreground mb-3 flex items-center gap-2">
            <Volume2 className="w-4 h-4" />
            Voice Settings
          </h3>
          <div className="space-y-2">
            <Label htmlFor="voice-select" className="text-xs">
              Narrator Voice
            </Label>
            <Select value={selectedVoice} onValueChange={setSelectedVoice}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select voice" />
              </SelectTrigger>
              <SelectContent>
                {voiceOptions.map((voice) => (
                  <SelectItem key={voice.id} value={voice.id}>
                    <div className="flex flex-col">
                      <span className="font-medium">{voice.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {voice.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator className="my-6" />

        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-sidebar-foreground flex items-center gap-2">
              <ImageIcon className="w-4 h-4" />
              AI Image Generator
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowImagePanel(!showImagePanel)}
            >
              {showImagePanel ? (
                <X className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </Button>
          </div>

          {showImagePanel && (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="image-prompt" className="text-xs">
                  Describe the image you want
                </Label>
                <Textarea
                  id="image-prompt"
                  placeholder="e.g., A modern office with people collaborating on a project..."
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  rows={3}
                  className="resize-none text-sm"
                />
              </div>

              <Button
                onClick={generateImage}
                disabled={isGeneratingImage || !imagePrompt.trim()}
                size="sm"
                className="w-full"
              >
                {isGeneratingImage ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border border-current border-t-transparent" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Image
                  </>
                )}
              </Button>

              {generatedImages.length > 0 && (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  <Label className="text-xs">Generated Images</Label>
                  {generatedImages.map((image) => (
                    <div key={image.id} className="relative group">
                      <div className="aspect-[4/3] bg-muted rounded-lg overflow-hidden border">
                        <img
                          src={image.url || "/placeholder.svg"}
                          alt={image.prompt}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                        {/* --- MODIFICATION START --- */}
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleAddImageFromGenerator(image.url)}
                          className="text-xs"
                        >
                          {imageTarget ? "Add to Bullet" : "Add to Slide"}
                        </Button>
                        {/* --- MODIFICATION END --- */}
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteGeneratedImage(image.id)}
                          className="text-xs"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {image.prompt}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <Separator className="my-6" />

        <div>
          <h3 className="text-sm font-medium text-sidebar-foreground mb-3">
            Import Content
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="w-full"
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload Text File
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md"
            onChange={handleFileUpload}
            className="hidden"
          />
          <p className="text-xs text-sidebar-foreground/60 mt-2">
            Upload a text file with slide titles and bullet points
          </p>
        </div>

        {showSuggestions &&
          (generationResult?.suggestions || pptResult?.suggestions) && (
            <>
              <Separator className="my-6" />
              <div>
                <h3 className="text-sm font-medium text-sidebar-foreground mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  AI Suggestions
                </h3>
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                  <p className="text-xs text-sidebar-foreground/80">
                    {generationResult?.suggestions || pptResult?.suggestions}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSuggestions(false)}
                  className="w-full mt-2 text-xs"
                >
                  Hide Suggestions
                </Button>
              </div>
            </>
          )}
      </div>

      <div className="flex-1 flex flex-col">
        {/* Top Header Section - No changes here */}
        <div className="border-b border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                LMS Module Creator
              </h1>
              <p className="text-muted-foreground">
                Create engaging learning modules with AI assistance
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 text-sm">
                {savedStatus === "saving" && (
                  <span className="text-muted-foreground">Saving...</span>
                )}
                {savedStatus === "saved" && (
                  <span className="text-green-600">Saved</span>
                )}
                {savedStatus === "unsaved" && (
                  <span className="text-amber-600">Unsaved changes</span>
                )}
                <Button variant="ghost" size="sm" onClick={autoSave}>
                  <Save className="w-4 h-4" />
                </Button>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {}}
                disabled={!canShowPreview()}
              >
                <Eye className="w-4 h-4 mr-2" />
                Full Preview
              </Button>
              {generatedHTML && (
                <Button variant="outline" size="sm" onClick={downloadHTML}>
                  <Download className="w-4 h-4 mr-2" />
                  Download HTML
                </Button>
              )}
              <Button
                onClick={handleGenerateAllImages}
                variant="outline"
                size="sm"
                disabled={isGenerating || isGeneratingAllImages}
              >
                {isGeneratingAllImages ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border border-current border-t-transparent" />
                    Generating Images...
                  </>
                ) : (
                  <>
                    <ImageIconBulk className="w-4 h-4 mr-2" />
                    Generate All Images
                  </>
                )}
              </Button>
              <Button
                onClick={generateModule}
                size="sm"
                disabled={isGenerating || isGeneratingAllImages}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
              >
                {isGenerating ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border border-current border-t-transparent" />
                    Enhancing with AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Enhance with AI
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-6xl mx-auto">
            <div
              className={`grid gap-6 ${
                canShowPreview() ? "grid-cols-2" : "grid-cols-1"
              }`}
            >
              <div className="space-y-6">
                {errors.length > 0 && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <ul className="list-disc list-inside space-y-1">
                        {errors.map((error, index) => (
                          <li key={index}>{error}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Module Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="module-title">Module Title *</Label>
                      <Input
                        id="module-title"
                        placeholder="Enter your module title..."
                        value={moduleTitle}
                        onChange={(e) => {
                          setModuleTitle(e.target.value);
                          setSavedStatus("unsaved");
                          regenerateHTML(slides);
                        }}
                        className="mt-1"
                        required
                      />
                    </div>
                    {selectedTemplate && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">
                          Selected Template:
                        </span>
                        <Badge variant="secondary">
                          {selectedTemplate.name}
                        </Badge>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Slide Content</CardTitle>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">
                          Slide {currentSlide + 1} of {slides.length}
                        </span>
                        <Button onClick={addSlide} size="sm" variant="outline">
                          <Plus className="w-4 h-4 mr-1" />
                          Add Slide
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex gap-2 flex-wrap">
                      {slides.map((slide, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-1 group"
                        >
                          <div className="flex items-center bg-card border rounded-lg">
                            <div className="p-1 cursor-grab active:cursor-grabbing opacity-50 group-hover:opacity-100">
                              <GripVertical className="w-3 h-3" />
                            </div>
                            <Button
                              variant={
                                currentSlide === index ? "default" : "ghost"
                              }
                              size="sm"
                              onClick={() => setCurrentSlide(index)}
                              className="rounded-l-none"
                            >
                              {index + 1}
                              {slide.title && (
                                <span className="ml-1 text-xs opacity-70 max-w-20 truncate">
                                  {slide.title}
                                </span>
                              )}
                            </Button>
                          </div>
                          {slides.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeSlide(index)}
                              className="text-destructive hover:text-destructive p-1 h-6 w-6"
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label htmlFor="slide-title">Slide Title *</Label>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              enhanceContent(
                                slides[currentSlide].title,
                                "title",
                                currentSlide
                              )
                            }
                            disabled={
                              isEnhancing[`title-${currentSlide}-undefined`] ||
                              !slides[currentSlide].title.trim()
                            }
                            className="text-xs"
                          >
                            {isEnhancing[`title-${currentSlide}-undefined`] ? (
                              <div className="w-3 h-3 animate-spin rounded-full border border-current border-t-transparent mr-1" />
                            ) : (
                              <Sparkles className="w-3 h-3 mr-1" />
                            )}
                          </Button>
                        </div>
                        <Input
                          id="slide-title"
                          placeholder="Enter slide title..."
                          value={slides[currentSlide].title}
                          onChange={(e) =>
                            updateSlideTitle(currentSlide, e.target.value)
                          }
                          required
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label>Bullet Points *</Label>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                handleGenerateBulletImages(currentSlide)
                              }
                              disabled={isGeneratingBulletImages[currentSlide]}
                              className="text-xs"
                            >
                              {isGeneratingBulletImages[currentSlide] ? (
                                <>
                                  <div className="w-3 h-3 animate-spin rounded-full border border-current border-t-transparent mr-1" />
                                  Generating...
                                </>
                              ) : (
                                <>
                                  <ImageIconBulk className="w-3 h-3 mr-1" />
                                  Generate Images for Points
                                </>
                              )}
                            </Button>
                            <Button
                              onClick={() => addBulletPoint(currentSlide)}
                              size="sm"
                              variant="outline"
                            >
                              <Plus className="w-4 h-4 mr-1" />
                              Add Point
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-4">
                          {/* --- MODIFICATION START: Updated Bullet Point rendering --- */}
                          {slides[currentSlide].bulletPoints.map(
                            (point, pointIndex) => (
                              <div
                                key={pointIndex}
                                className="p-3 border rounded-lg bg-muted/30 space-y-3"
                              >
                                <div className="flex gap-2">
                                  <Input
                                    placeholder={`Bullet point ${
                                      pointIndex + 1
                                    }...`}
                                    value={point.text}
                                    onChange={(e) =>
                                      updateBulletPoint(
                                        currentSlide,
                                        pointIndex,
                                        e.target.value
                                      )
                                    }
                                    className="flex-1"
                                  />
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      enhanceContent(
                                        point.text,
                                        "bullet-point",
                                        currentSlide,
                                        pointIndex
                                      )
                                    }
                                    disabled={
                                      isEnhancing[
                                        `bullet-point-${currentSlide}-${pointIndex}`
                                      ] || !point.text.trim()
                                    }
                                  >
                                    {isEnhancing[
                                      `bullet-point-${currentSlide}-${pointIndex}`
                                    ] ? (
                                      <div className="w-3 h-3 animate-spin rounded-full border border-current border-t-transparent" />
                                    ) : (
                                      <Sparkles className="w-3 h-3" />
                                    )}
                                  </Button>
                                  {slides[currentSlide].bulletPoints.length >
                                    1 && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        removeBulletPoint(
                                          currentSlide,
                                          pointIndex
                                        )
                                      }
                                      className="text-destructive hover:text-destructive"
                                    >
                                      <X className="w-4 h-4" />
                                    </Button>
                                  )}
                                </div>

                                {/* Image section for the bullet point */}
                                <div>
                                  {point.imageUrl ? (
                                    <div className="relative aspect-[16/9] bg-muted rounded-md overflow-hidden border">
                                      <img
                                        src={point.imageUrl}
                                        alt={`Bullet point ${
                                          pointIndex + 1
                                        } image`}
                                        className="w-full h-full object-cover"
                                      />
                                      <Button
                                        variant="destructive"
                                        size="icon"
                                        onClick={() =>
                                          removeImageFromBulletPoint(
                                            currentSlide,
                                            pointIndex
                                          )
                                        }
                                        className="absolute top-2 right-2 h-7 w-7"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="aspect-[16/9] bg-muted/50 rounded-md border-2 border-dashed border-muted-foreground/25 flex items-center justify-center">
                                      <div className="text-center">
                                        <ImageIcon className="w-6 h-6 mx-auto mb-1 text-muted-foreground/50" />
                                        <p className="text-xs text-muted-foreground">
                                          No image for this point
                                        </p>
                                        <Button
                                          variant="link"
                                          size="sm"
                                          onClick={() => {
                                            setImageTarget({
                                              slideIndex: currentSlide,
                                              pointIndex,
                                            });
                                            setShowImagePanel(true);
                                          }}
                                          className="text-xs h-auto p-0 mt-1"
                                        >
                                          Add from Generator
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          )}
                          {/* --- MODIFICATION END --- */}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label className="flex items-center gap-2">
                            <ImageIcon className="w-4 h-4" />
                            Main Slide Image (Background)
                          </Label>
                          {slides[currentSlide].imageUrl && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeImageFromSlide(currentSlide)}
                              className="text-destructive hover:text-destructive text-xs"
                            >
                              <X className="w-3 h-3 mr-1" />
                              Remove
                            </Button>
                          )}
                        </div>

                        {slides[currentSlide].imageUrl ? (
                          <div className="aspect-[16/9] bg-muted rounded-lg overflow-hidden border">
                            <img
                              src={
                                slides[currentSlide].imageUrl ||
                                "/placeholder.svg"
                              }
                              alt="Slide image"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="aspect-[16/9] bg-muted rounded-lg border-2 border-dashed border-muted-foreground/25 flex items-center justify-center">
                            <div className="text-center">
                              <ImageIcon className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                              <p className="text-sm text-muted-foreground">
                                No background image
                              </p>
                              <p className="text-xs text-muted-foreground/70">
                                Use AI Generator and click "Add to Slide"
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        {/* Narrator Notes Section - No changes here */}
                        <div className="flex items-center justify-between mb-2">
                          <Label
                            htmlFor="narrator-notes"
                            className="flex items-center gap-2"
                          >
                            <Mic className="w-4 h-4" />
                            Narrator Notes
                          </Label>
                          <div className="flex items-center gap-2">
                            {audioUrls[currentSlide] && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleAudio(currentSlide)}
                                className="text-xs"
                              >
                                {isPlaying[currentSlide] ? (
                                  <>
                                    <Pause className="w-3 h-3 mr-1" />
                                    Pause
                                  </>
                                ) : (
                                  <>
                                    <Play className="w-3 h-3 mr-1" />
                                    Play
                                  </>
                                )}
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => generateVoice(currentSlide)}
                              disabled={
                                isGeneratingVoice[currentSlide] ||
                                !slides[currentSlide].narratorNotes?.some(
                                  (note: string) => note.trim()
                                )
                              }
                              className="text-xs"
                            >
                              {isGeneratingVoice[currentSlide] ? (
                                <>
                                  <div className="w-3 h-3 animate-spin rounded-full border border-current border-t-transparent mr-1" />
                                  Generating...
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3 h-3 mr-1" />
                                  Generate Voice
                                </>
                              )}
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {slides[currentSlide].narratorNotes?.map(
                            (note: string, index: number) => (
                              <div
                                key={index}
                                className="flex items-center gap-2"
                              >
                                <span className="text-sm text-gray-500 min-w-[20px]">
                                  •
                                </span>
                                <Input
                                  placeholder={`Narrator note ${index + 1}...`}
                                  value={note}
                                  onChange={(e) =>
                                    updateNarratorNotes(
                                      currentSlide,
                                      index,
                                      e.target.value
                                    )
                                  }
                                  className="flex-1"
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    removeNarratorNote(currentSlide, index)
                                  }
                                  className="text-red-500 hover:text-red-700 p-1"
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            )
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => addNarratorNote(currentSlide)}
                            className="text-blue-500 hover:text-blue-700 flex items-center gap-1"
                          >
                            <Plus className="w-4 h-4" />
                            Add Narrator Note
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {canShowPreview() && (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Monitor className="w-5 h-5" />
                        Live Preview
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <LivePreview
                        moduleTitle={moduleTitle}
                        slides={slides.map((slide) => ({
                          ...slide,
                          bulletPoints: slide.bulletPoints.map(
                            (point) => point.text
                          ),
                        }))}
                        templateId={selectedTemplate?.id || "modern-slides"}
                        templateName={selectedTemplate?.name || "Modern Slides"}
                      />
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
