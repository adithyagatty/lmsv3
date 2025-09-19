interface SlideContent {
  title: string
  bulletPoints: string[]
  narratorNotes: string
  audioUrl?: string
  imageUrl?: string
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const generateBankTemplateHTML = (moduleTitle: string, slides: SlideContent[]): string => {
  console.log(
    "Generating Bank Template HTML with slides:",
    slides.map((s) => ({
      title: s.title,
      hasAudio: !!s.audioUrl,
      hasImage: !!s.imageUrl,
    })),
  )

  const slidesHTML = slides
    .map(
      (slide, index) => `
    <div class="slide ${index === 0 ? "" : "hidden"}" id="slide-${index + 1}">
      <!-- Header with logo -->
      <div class="header">
        <div class="logo">
          <img src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiByeD0iOCIgZmlsbD0iIzJkMWI2OSIvPgo8dGV4dCB4PSIyMCIgeT0iMjYiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZm9udC13ZWlnaHQ9ImJvbGQiIGZpbGw9IndoaXRlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5CQU5LPC90ZXh0Pgo8L3N2Zz4K" alt="Bank Logo" class="logo-image">
        </div>
      </div>

      <!-- Main content area -->
      <div class="content">
        <div class="module-title">${escapeHtml(moduleTitle)}</div>
        <h1 class="slide-title">${escapeHtml(slide.title)}</h1>
        <div class="content-grid">
          <!-- Left side - infographic points -->
          <div class="bullet-points">
            <ul>
              ${slide.bulletPoints
                .map(
                  (point, pointIndex) => `
                <li class="infographic-item">
                  <div class="icon-container">
                    <svg class="infographic-icon" viewBox="0 0 24 24" fill="none">
                      ${getIconForPoint(pointIndex)}
                    </svg>
                  </div>
                  <span class="point-text">${escapeHtml(point)}</span>
                </li>
              `,
                )
                .join("")}
            </ul>
          </div>

          <!-- Right side - image or placeholder -->
          ${
            slide.imageUrl
              ? `<div class="slide-image">
                   <img src="${slide.imageUrl}" alt="${escapeHtml(slide.title)}" />
                 </div>`
              : `<div class="image-placeholder">
                   <div class="placeholder-pattern"></div>
                   <div class="placeholder-text">
                     <div>IMAGE</div>
                     <div>PLACEHOLDER</div>
                   </div>
                 </div>`
          }
        </div>
      </div>

      <!-- Navigation controls -->
      <div class="navigation">
        <!-- Using direct onclick like LMS v1 template -->
        <button class="nav-btn" onclick="${index === 0 ? `playNarrator(${index})` : "previousSlide()"}" id="prev-btn-${index + 1}">
          ${index === 0 ? "🔊 Start" : "← Previous"}
        </button>
        <div class="slide-counter">
          <span id="current-slide-${index + 1}">${
            index + 1
          }</span>/<span id="total-slides-${index + 1}">${slides.length}</span>
        </div>
        <button class="nav-btn" onclick="nextSlide()" id="next-btn-${index + 1}">Next →</button>
      </div>
      
      <!-- Hidden narrator text like LMS v1 template -->
      <div class="narrator-text" style="display: none;" data-slide="${index}">${escapeHtml(slide.narratorNotes || slide.title || "")}</div>
      
      <!-- Use existing audioUrl from slide data instead of generating new audio -->
      ${
        slide.audioUrl
          ? `<audio class="embedded-audio" data-slide="${index}" style="display: none;" preload="auto" crossorigin="anonymous">
        <source src="${slide.audioUrl}" type="audio/mpeg">
        <source src="${slide.audioUrl}" type="audio/mp3">
      </audio>`
          : `<!-- No audio URL provided for slide ${index} -->`
      }
    </div>
  `,
    )
    .join("")

  const audioScript = `
    let currentAudio = null;
    let isPlaying = false;

    document.addEventListener('DOMContentLoaded', function() {
      const embeddedAudios = document.querySelectorAll('audio.embedded-audio');
      console.log('[v0] Found embedded audio elements:', embeddedAudios.length);
      embeddedAudios.forEach((audio, index) => {
        console.log('[v0] Audio element', index, '- data-slide:', audio.getAttribute('data-slide'), 'src length:', audio.querySelector('source')?.src?.length || 0);
      });
    });

    function playNarrator(slideIndex) {
      console.log('[v0] Playing narrator for slide:', slideIndex);
      
      const narratorText = document.querySelector(\`[data-slide="\${slideIndex}"].narrator-text\`)?.textContent;
      console.log('[v0] Narrator text:', narratorText);

      if (isPlaying && currentAudio) {
        // Stop current audio (either HTML5 audio or speech synthesis)
        if (currentAudio.pause) {
          currentAudio.pause();
          currentAudio.currentTime = 0;
        } else if (currentAudio.cancel) {
          currentAudio.cancel();
        }
        isPlaying = false;
        currentAudio = null;
        console.log('[v0] Stopped current audio, starting new audio');
      }

      const embeddedAudio = document.querySelector(\`audio.embedded-audio[data-slide="\${slideIndex}"]\`);
      console.log('[v0] Found embedded audio element:', !!embeddedAudio);
      
      if (embeddedAudio) {
        console.log('[v0] Using embedded audio from app');
        console.log('[v0] Audio src length:', embeddedAudio.querySelector('source')?.src?.length || 0);
        
        embeddedAudio.currentTime = 0;
        
        embeddedAudio.addEventListener('loadeddata', () => {
          console.log('[v0] Embedded audio loaded successfully');
          if (!isPlaying) {
            isPlaying = true;
            currentAudio = embeddedAudio;
            embeddedAudio.play().then(() => {
              console.log('[v0] Embedded audio started playing successfully');
              showAudioStatus();
            }).catch((error) => {
              console.log('[v0] Embedded audio play failed:', error);
              isPlaying = false;
              fallbackToSpeechSynthesis();
            });
          }
        }, { once: true });
        
        embeddedAudio.addEventListener('error', (e) => {
          console.log('[v0] Embedded audio error:', e);
          console.log('[v0] Audio error details:', e.target.error);
          fallbackToSpeechSynthesis();
        }, { once: true });
        
        embeddedAudio.addEventListener('ended', () => {
          console.log('[v0] Embedded audio ended');
          isPlaying = false;
          currentAudio = null;
        }, { once: true });
        
        // Try to load and play the embedded audio
        embeddedAudio.load();
        
        setTimeout(() => {
          if (!isPlaying) {
            console.log('[v0] Embedded audio timeout (1s), using fallback');
            fallbackToSpeechSynthesis();
          }
        }, 1000);
        
      } else {
        console.log('[v0] No embedded audio found, using Web Speech API');
        fallbackToSpeechSynthesis();
      }
      
      function fallbackToSpeechSynthesis() {
        console.log('[v0] Using Web Speech API fallback');
        
        if ('speechSynthesis' in window && narratorText) {
          // Cancel any existing speech
          speechSynthesis.cancel();
          
          const utterance = new SpeechSynthesisUtterance(narratorText);
          utterance.rate = 0.9;
          utterance.pitch = 1.0;
          utterance.volume = 0.8;

          utterance.onstart = () => {
            isPlaying = true;
            console.log('[v0] Speech synthesis started');
            showAudioStatus();
          };

          utterance.onend = () => {
            isPlaying = false;
            console.log('[v0] Speech synthesis ended');
            currentAudio = null;
          };

          utterance.onerror = (e) => {
            console.log('[v0] Speech synthesis error:', e.error);
            isPlaying = false;
            currentAudio = null;
          };

          currentAudio = utterance;
          speechSynthesis.speak(utterance);
          console.log('[v0] Started speech synthesis');
        } else {
          console.log('[v0] Speech synthesis not supported or no narrator text');
          alert('Text-to-speech is not supported in your browser or no narrator text available.');
        }
      }
    }

    function showAudioStatus() {
      const status = document.getElementById('audioStatus');
      if (status) {
        status.classList.add('playing');
        setTimeout(() => {
          status.classList.remove('playing');
        }, 3000);
      }
    }
  `

  // Read the template file and replace placeholders
  const template = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(moduleTitle)}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
            background: #f0f0f0;
            min-height: 100vh;
            margin: 0;
            padding: 0;
        }

        .presentation-container {
            width: 100vw;
            height: 100vh;
            position: relative;
            overflow: hidden;
        }

        .slide {
            width: 100%;
            height: 100vh;
            background: linear-gradient(135deg, #2d1b69 0%, #4a2c7a 25%, #6b3d8f 50%, #8b4fa3 75%, #a661b7 100%);
            position: relative;
            display: flex;
            flex-direction: column;
            padding: 40px;
            color: white;
        }

        .slide.hidden {
            display: none;
        }

        /* Add glowing effects */
        .slide::before {
            content: "";
            position: absolute;
            top: 20%;
            left: 10%;
            width: 300px;
            height: 300px;
            background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
            border-radius: 50%;
            pointer-events: none;
        }

        .slide::after {
            content: "";
            position: absolute;
            bottom: 20%;
            right: 15%;
            width: 200px;
            height: 200px;
            background: radial-gradient(circle, rgba(255, 200, 100, 0.15) 0%, transparent 70%);
            border-radius: 50%;
            pointer-events: none;
        }

        .header {
            display: flex;
            align-items: center;
            margin-bottom: 40px;
            z-index: 10;
            position: relative;
        }

        .logo {
            position: absolute;
            top: -25px;
            left: -25px;
            z-index: 20;
        }

        .logo-image {
            height: 45px;
            width: auto;
            object-fit: contain;
        }

        .content {
            flex: 1;
            display: flex;
            flex-direction: column;
            z-index: 10;
            position: relative;
            margin-bottom: 80px; /* Add space for navigation */
        }

        .module-title {
            background: rgba(255, 255, 255, 0.9);
            color: #2d1b69;
            padding: 12px 24px;
            border-radius: 6px;
            font-size: 1.2rem;
            font-weight: 600;
            text-align: center;
            margin: 0 auto 30px auto;
            width: fit-content;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .slide-title {
            font-size: 3.5rem;
            font-weight: 300;
            text-align: center;
            margin-bottom: 60px;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
        }

        .content-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 60px;
            flex: 1;
            align-items: center;
        }

        .bullet-points {
            position: absolute;
            left: 100px;
            top: 50%;
            transform: translateY(-50%);
        }

        .bullet-points ul {
            list-style: none;
            font-size: 1.8rem;
            line-height: 1.8;
            font-weight: 300;
        }

        .bullet-points li {
            margin-bottom: 12px;
        }

        /* Simplified bullet point styling - always visible by default */
        .infographic-item {
            display: flex;
            align-items: center;
            gap: 20px;
            padding: 15px 20px;
            border-radius: 12px;
            background: rgba(255, 255, 255, 0.08);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.15);
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            cursor: pointer;
            position: relative;
            overflow: hidden;
            opacity: 1; /* Always visible */
            visibility: visible; /* Always visible */
            transform: translateX(0) scale(1); /* Normal position */
            margin-bottom: 20px;
        }

        .infographic-item::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255, 215, 0, 0.1), transparent);
            transition: left 0.5s ease;
        }

        .infographic-item:hover {
            transform: translateX(10px);
            background: rgba(255, 255, 255, 0.12);
            border-color: rgba(255, 215, 0, 0.3);
            box-shadow: 0 8px 32px rgba(255, 215, 0, 0.15);
        }

        .infographic-item:hover::before {
            left: 100%;
        }

        .icon-container {
            width: 50px;
            height: 50px;
            background: linear-gradient(135deg, #FFD700, #FFA500);
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 15px rgba(255, 215, 0, 0.3);
            transition: all 0.3s ease;
            flex-shrink: 0;
        }

        .infographic-item:hover .icon-container {
            transform: scale(1.1) rotate(5deg);
            box-shadow: 0 6px 25px rgba(255, 215, 0, 0.4);
        }

        .infographic-icon {
            width: 24px;
            height: 24px;
            color: #2d1b69;
        }

        .point-text {
            font-size: 1.6rem;
            font-weight: 500;
            color: rgba(255, 255, 255, 0.95);
            transition: color 0.3s ease;
        }

        .infographic-item:hover .point-text {
            color: #FFD700;
        }

        /* Simplified image placeholder - always visible */
        .image-placeholder {
            background: rgba(255, 255, 255, 0.1);
            border: 2px dashed rgba(255, 255, 255, 0.3);
            border-radius: 8px;
            width: 300px;
            height: 300px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            position: absolute;
            right: 60px;
            top: 50%;
            transform: translateY(-50%);
            overflow: hidden;
            opacity: 1; /* Always visible */
            visibility: visible; /* Always visible */
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .slide-image {
            background: rgba(255, 255, 255, 0.1);
            border: 2px solid rgba(255, 255, 255, 0.3);
            border-radius: 8px;
            width: 300px;
            height: 300px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            position: absolute;
            right: 60px;
            top: 50%;
            transform: translateY(-50%);
            overflow: hidden;
            opacity: 1;
            visibility: visible;
        }

        .slide-image img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            border-radius: 6px;
        }

        .placeholder-pattern {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-image: repeating-linear-gradient(45deg,
                rgba(255, 255, 255, 0.1) 0px,
                rgba(255, 255, 255, 0.1) 10px,
                transparent 10px,
                transparent 20px);
        }

        .placeholder-text {
            text-align: center;
            font-size: 1.2rem;
            font-weight: 600;
            z-index: 2;
            position: relative;
        }

        .navigation {
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 20px;
            margin-top: 30px;
            z-index: 1000;
            position: relative;
            pointer-events: auto;
        }

        .nav-btn {
            background: rgba(255, 255, 255, 0.9);
            color: #2d1b69;
            border: none;
            padding: 10px 20px;
            border-radius: 4px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s ease;
            position: relative;
            z-index: 1001;
            pointer-events: auto;
            min-width: 100px;
            min-height: 40px;
        }

        .nav-btn:hover {
            background: white;
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        }

        .nav-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
            transform: none;
            pointer-events: auto;
        }

        .slide-counter {
            background: rgba(0, 0, 0, 0.5);
            color: white;
            padding: 8px 16px;
            border-radius: 4px;
            font-weight: 600;
            min-width: 60px;
            text-align: center;
            z-index: 999;
            position: relative;
        }

        .audio-status {
            position: absolute;
            top: 1rem;
            right: 1rem;
            background: rgba(0, 0, 0, 0.7);
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 20px;
            font-size: 0.8rem;
            opacity: 0;
            transition: opacity 0.3s ease;
            z-index: 500;
            pointer-events: none;
        }

        .audio-status.playing {
            opacity: 1;
        }

        /* Responsive design */
        @media (max-width: 768px) {
            .slide {
                padding: 20px;
            }

            .slide-title {
                font-size: 2.5rem;
                margin-bottom: 40px;
            }

            .content-grid {
                grid-template-columns: 1fr;
                gap: 30px;
            }

            .bullet-points ul {
                font-size: 1.4rem;
            }

            .navigation {
                flex-wrap: wrap;
                gap: 10px;
            }

            .nav-btn {
                padding: 8px 16px;
                font-size: 14px;
            }
        }

        @media (max-width: 480px) {
            .slide-title {
                font-size: 2rem;
            }

            .bullet-points ul {
                font-size: 1.2rem;
                line-height: 2;
            }

            .image-placeholder, .slide-image {
                height: 200px;
            }
        }
    </style>
</head>
<body>
    <div class="presentation-container">
        <div class="audio-status" id="audioStatus">🔊 Playing narration...</div>
        
        ${slidesHTML}
    </div>

    <script>
        ${audioScript}
        
        function nextSlide() {
            const slides = document.querySelectorAll(".slide");
            const totalSlides = slides.length;
            let currentSlide = 0;

            slides.forEach((slide, index) => {
                if (!slide.classList.contains("hidden")) {
                    currentSlide = index + 1;
                }
            });

            if (currentSlide < totalSlides) {
                const targetSlide = document.getElementById(\`slide-\${currentSlide + 1}\`);
                if (targetSlide) {
                    slides.forEach((slide) => slide.classList.add("hidden"));
                    targetSlide.classList.remove("hidden");
                }
                playNarrator(currentSlide);
            }
        }

        function previousSlide() {
            const slides = document.querySelectorAll(".slide");
            const totalSlides = slides.length;
            let currentSlide = 0;

            slides.forEach((slide, index) => {
                if (!slide.classList.contains("hidden")) {
                    currentSlide = index + 1;
                }
            });

            if (currentSlide > 1) {
                const targetSlide = document.getElementById(\`slide-\${currentSlide - 1}\`);
                if (targetSlide) {
                    slides.forEach((slide) => slide.classList.add("hidden"));
                    targetSlide.classList.remove("hidden");
                }
                playNarrator(currentSlide - 2);
            }
        }
    </script>
</body>
</html>`

  return template
}

function getIconForPoint(index: number): string {
  const icons = [
    // Star icon
    '<path d="M12 2L13.09 8.26L22 9L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9L8.91 8.26L12 2Z" fill="currentColor"/>',
    // Share/Network icon
    '<path d="M16 4C18.2 4 20 5.8 20 8C20 10.2 18.2 12 16 12C15.7 12 15.4 12 15.1 11.9L12.3 17.2C12.6 17.7 12.9 18.4 12.9 19.1C12.9 21.3 11.1 23.1 8.9 23.1C6.7 23.1 4.9 21.3 4.9 19.1C4.9 16.9 6.7 15.1 8.9 15.1C9.2 15.1 9.5 15.1 9.8 15.2L12.6 9.9C12.3 9.4 12 8.7 12 8C12 5.8 13.8 4 16 4Z" fill="currentColor"/>',
    // Check mark icon
    '<path d="M9.4 16.6L4.8 12L3.4 13.4L9.4 19.4L20.6 8.2L19.2 6.8L9.4 16.6Z" fill="currentColor"/>',
    // Shield icon
    '<path d="M12 1L3 5V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V5L12 1ZM10 17L6 13L7.41 11.59L10 14.17L16.59 7.58L18 9L10 17Z" fill="currentColor"/>',
    // Money/Dollar icon
    '<path d="M11.8 10.9C9.53 10.31 8.8 9.7 8.8 8.75C8.8 7.66 9.81 6.9 11.5 6.9C13.28 6.9 13.94 7.75 14 9H16.21C16.14 7.28 15.09 5.7 13 5.19V3H10V5.16C8.06 5.58 6.5 6.84 6.5 8.77C6.5 11.08 8.41 12.23 11.2 12.9C13.7 13.5 14.2 14.38 14.2 15.31C14.2 16 13.71 17.1 11.5 17.1C9.44 17.1 8.63 16.18 8.5 15H6.32C6.44 17.19 8.08 18.42 10 18.83V21H13V18.85C14.95 18.5 16.5 17.35 16.5 15.3C16.5 12.46 14.07 11.5 11.8 10.9Z" fill="currentColor"/>',
    // Lock icon
    '<path d="M18 8H17V6C17 3.24 14.76 1 12 1S7 3.24 7 6V8H6C4.9 8 4 8.9 4 10V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V10C20 8.9 19.1 8 18 8ZM9 6C9 4.34 10.34 3 12 3S15 4.34 15 6V8H9V6ZM18 20H6V10H18V20ZM12 17C13.1 17 14 16.1 14 15S13.1 13 12 13 10 13.9 10 15 10.9 17 12 17Z" fill="currentColor"/>',
  ]

  return icons[index % icons.length]
}

export function generateBankHTML(moduleTitle: string, slides: SlideContent[], templateId: string): string {
  return generateBankTemplateHTML(moduleTitle, slides)
}

export class BankHTMLGenerator {
  static generate(moduleTitle: string, slides: SlideContent[], templateId: string): string {
    return generateBankHTML(moduleTitle, slides, templateId)
  }
}
