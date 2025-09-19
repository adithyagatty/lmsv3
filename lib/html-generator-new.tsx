interface SlideContent {
  title: string
  bulletPoints: string[]
  narratorNotes: string[] // Changed from string to string[] for individual narrator notes
  audioUrl?: string
  imageUrl?: string
  audioData?: { [noteIndex: number]: string } // Changed from string[] to object with noteIndex keys
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const generateLMSv2HTML = (moduleTitle: string, slides: SlideContent[], templateId: string): string => {
  console.log(
    "[v0] Generating LMS v2 HTML with slides:",
    slides.map((s) => ({
      title: s.title,
      bulletPointsCount: s.bulletPoints?.length || 0,
      hasAudio: !!s.audioUrl,
      narratorNotesLength: s.narratorNotes?.length || 0,
      hasAudioData: !!(s.audioData && Object.keys(s.audioData).length > 0),
      audioDataKeys: s.audioData ? Object.keys(s.audioData) : [],
    })),
  )

  const slidesHTML = slides
    .map((slide, index) => {
      const bulletPoints = Array.isArray(slide.bulletPoints) ? slide.bulletPoints : []
      console.log(`[v0] Processing slide ${index}: "${slide.title}" with ${bulletPoints.length} bullet points`)

      return `
    <div class="slide ${index === 0 ? "active" : ""}" data-slide="${index}">
      <div class="slide-header">
        <div class="bank-logo">
          <div class="logo-icon">⭐</div>
          <span class="bank-name">Karnataka Bank</span>
        </div>
        <div class="accent-bar"></div>
      </div>
      
      <div class="slide-content">
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        
        <div class="content-layout">
          <div class="text-content">
            ${
              bulletPoints.length > 0
                ? `
              <div class="bullet-points">
                ${bulletPoints
                  .map((point, pointIndex) => {
                    const escapedPoint = escapeHtml(point)
                    console.log(`[v0] Processing bullet point: "${point}" -> "${escapedPoint}"`)

                    // Check if it's a numbered point or regular bullet
                    const isNumbered = /^\d+\./.test(point.trim())
                    const displayText = isNumbered ? escapedPoint : escapedPoint

                    return `
                    <div class="bullet-item ${isNumbered ? "numbered" : "regular"}" data-point-index="${pointIndex}" style="opacity: 0; transform: translateY(20px); transition: all 0.6s ease; visibility: hidden;">
                      ${isNumbered ? `<span class="bullet-number">${pointIndex + 1}.</span>` : ""}
                      <span class="bullet-text">${displayText}</span>
                    </div>
                  `
                  })
                  .join("")}
              </div>
            `
                : ""
            }
          </div>
          
          <div class="image-section">
            ${
              slide.imageUrl
                ? `<img src="${slide.imageUrl}" alt="${escapeHtml(slide.title)}" class="slide-image" />`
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
      </div>
      
      ${
        slide.narratorNotes && slide.narratorNotes.length > 0
          ? `
        <div class="narrator-notes" style="display: none;">
          ${slide.narratorNotes
            .map(
              (note, noteIndex) => `
            <div class="narrator-note" data-note-index="${noteIndex}">
              <span class="note-text">${escapeHtml(note)}</span>
              <audio class="note-audio" preload="metadata" ${
                slide.audioData && slide.audioData[noteIndex]
                  ? `src="${slide.audioData[noteIndex]}"`
                  : 'data-note-text="' + escapeHtml(note) + '"'
              }></audio>
            </div>
          `,
            )
            .join("")}
        </div>
      `
          : ""
      }
    </div>
  `
    })
    .join("")

  const scriptContent = `
        let currentSlideIndex = 0;
        const totalSlides = ${slides.length};
        let isPlaying = {};
        let currentSlideAudio = null;

        function stopAllNarration() {
            if (currentSlideAudio) {
                currentSlideAudio.pause();
                currentSlideAudio.currentTime = 0;
                currentSlideAudio.onended = null;
                currentSlideAudio.onerror = null;
                currentSlideAudio = null;
            }
            Object.keys(isPlaying).forEach(key => {
                isPlaying[key] = false;
            });
        }

        async function playNarrator(slideIndex) {
            const slide = document.querySelector('[data-slide="' + slideIndex + '"]');
            if (!slide) return;

            stopAllNarration();
            isPlaying[slideIndex] = true;

            const allBulletPoints = slide.querySelectorAll('.bullet-item');
            allBulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });

            const audioFiles = Array.from(slide.querySelectorAll('.note-audio'));
            if (audioFiles.length === 0) {
                isPlaying[slideIndex] = false;
                return;
            }

            const hasValidAudio = audioFiles.some(audio => audio.src && audio.src.startsWith('data:audio/mp3;base64,'));
            if (!hasValidAudio) {
                console.warn('Audio not available for this slide.');
                isPlaying[slideIndex] = false;
                return;
            }

            let currentIndex = 0;
            function playNext() {
                if (currentIndex >= audioFiles.length || !isPlaying[slideIndex]) {
                    isPlaying[slideIndex] = false;
                    currentSlideAudio = null;
                    return;
                }

                const audio = audioFiles[currentIndex];
                currentSlideAudio = audio;

                const bulletPoint = slide.querySelector('[data-point-index="' + currentIndex + '"]');
                if (bulletPoint) {
                    bulletPoint.style.visibility = 'visible';
                    bulletPoint.style.opacity = '1';
                    bulletPoint.style.transform = 'translateY(0)';
                }

                audio.onended = () => {
                    currentIndex++;
                    setTimeout(playNext, 300);
                };
                audio.onerror = () => {
                    console.error('Error playing audio for note:', currentIndex);
                    currentIndex++;
                    setTimeout(playNext, 100);
                };

                if (audio.src && audio.src.startsWith('data:audio/mp3;base64,')) {
                    audio.play().catch(error => {
                        console.error('Error playing audio:', error);
                        currentIndex++;
                        setTimeout(playNext, 100);
                    });
                } else {
                    currentIndex++;
                    setTimeout(playNext, 100);
                }
            }
            playNext();
        }

        function resetSlideAnimation(slideIndex) {
            const slide = document.querySelector('[data-slide="' + slideIndex + '"]');
            if (!slide) return;
            const bulletPoints = slide.querySelectorAll('.bullet-item');
            bulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
        }

        function updateSlideCounter() {
            const currentSlideEl = document.querySelector('.current-slide');
            if (currentSlideEl) {
                currentSlideEl.textContent = currentSlideIndex + 1;
            }
        }

        function updateIndicators() {
            document.querySelectorAll('.indicator').forEach((indicator, index) => {
                indicator.classList.toggle('active', index === currentSlideIndex);
            });
        }

        function updateNavButtons() {
            const prevBtn = document.getElementById('prevBtn');
            const nextBtn = document.getElementById('nextBtn');
            if (!prevBtn || !nextBtn) return;

            if (currentSlideIndex === 0) {
                prevBtn.textContent = '🔊 Start';
            } else {
                prevBtn.textContent = '← Previous';
            }
            prevBtn.disabled = false;
            nextBtn.disabled = currentSlideIndex === totalSlides - 1;
        }

        function showSlide(index) {
            if (index < 0 || index >= totalSlides) return;
            stopAllNarration();
            document.querySelectorAll('.slide').forEach((slide, i) => {
                slide.classList.toggle('active', i === index);
            });
            currentSlideIndex = index;
            updateSlideCounter();
            updateIndicators();
            updateNavButtons();
            resetSlideAnimation(index);
            setTimeout(() => playNarrator(index), 500); // Auto-play narration on slide change
        }

        function nextSlide() {
            if (currentSlideIndex < totalSlides - 1) {
                showSlide(currentSlideIndex + 1);
            }
        }

        function previousSlide() {
            if (currentSlideIndex === 0) {
                playNarrator(0); // Special action for the 'Start' button
            } else if (currentSlideIndex > 0) {
                showSlide(currentSlideIndex - 1);
            }
        }

        function goToSlide(index) {
            if (index !== currentSlideIndex) {
                showSlide(index);
            }
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                nextSlide();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                previousSlide();
            }
        });

        document.addEventListener('DOMContentLoaded', () => {
            updateNavButtons();
        });
    `

  return `<!DOCTYPE html>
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
            font-family: 'Arial', sans-serif;
            background: #f5f5f5;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }

        .container {
            background: white;
            border-radius: 0;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
            width: 100%;
            max-width: 1200px;
            min-height: 700px;
            overflow: hidden;
            position: relative;
        }

        .header {
            background: white;
            color: #333;
            padding: 1rem 2rem;
            text-align: center;
            border-bottom: 1px solid #e0e0e0;
        }

        .module-title {
            font-size: 1.8rem;
            font-weight: 600;
            margin-bottom: 0.5rem;
            color: #333;
        }

        .slide-counter {
            font-size: 1rem;
            color: #666;
        }

        .slides-container {
            position: relative;
            height: 500px;
            overflow: hidden;
        }

        .slide {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.5s ease-in-out;
            background: white;
            padding-bottom: 50px; /* Space for potential controls, now just padding */
        }

        .slide.active {
            opacity: 1;
            transform: translateX(0);
        }

        .slide-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 1rem 2rem;
            background: white;
            border-bottom: 1px solid #e0e0e0;
        }

        .bank-logo {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            color: #8B5A96;
            font-weight: 600;
        }

        .logo-icon {
            font-size: 1.2rem;
        }

        .bank-name {
            font-size: 1rem;
        }

        .accent-bar {
            width: 60px;
            height: 40px;
            background: linear-gradient(135deg, #8B5A96 0%, #C75B9B 100%);
            border-radius: 4px;
        }

        .slide-content {
            padding: 2rem;
            height: calc(100% - 80px);
            display: flex;
            flex-direction: column;
        }

        .slide-title {
            font-size: 2.2rem;
            font-weight: 600;
            color: #8B5A96;
            margin-bottom: 2rem;
            line-height: 1.2;
        }

        .content-layout {
            display: grid;
            grid-template-columns: 2fr 1fr;
            gap: 3rem;
            flex: 1;
            align-items: start;
        }

        .text-content {
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            height: 100%;
        }

        .bullet-points {
            display: flex;
            flex-direction: column;
            gap: 1rem;
        }

        .bullet-item {
            display: flex;
            align-items: flex-start;
            gap: 0.75rem;
            line-height: 1.6;
            font-size: 1rem;
            color: #333;
        }

        .bullet-item.numbered {
            font-weight: 500;
        }

        .bullet-number {
            font-weight: 700;
            color: #8B5A96;
            min-width: 1.5rem;
        }

        .bullet-text {
            flex: 1;
            word-wrap: break-word;
            overflow-wrap: break-word;
            hyphens: auto;
        }

        .bullet-item.regular::before {
            content: '•';
            color: #8B5A96;
            font-weight: bold;
            font-size: 1.2rem;
            min-width: 1rem;
        }

        .image-section {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 300px;
        }

        .slide-image {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            border-radius: 8px;
        }

        .image-placeholder {
            width: 100%;
            height: 100%;
            background: #f8f9fa;
            border: 2px dashed #ddd;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
        }
        
        .placeholder-pattern {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: repeating-linear-gradient(
                45deg,
                #f0f0f0,
                #f0f0f0 10px,
                #f8f8f8 10px,
                #f8f8f8 20px
            );
            border-radius: 6px;
            opacity: 0.5;
        }

        .placeholder-text {
            text-align: center;
            color: #999;
            font-weight: 600;
            font-size: 0.9rem;
            z-index: 1;
        }

        .navigation {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 1.5rem 2rem;
            background: #f8f9fa;
            border-top: 1px solid #e0e0e0;
        }

        .nav-btn {
            background: #8B5A96;
            color: white;
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: 6px;
            cursor: pointer;
            font-size: 1rem;
            font-weight: 500;
            transition: all 0.3s ease;
        }

        .nav-btn:hover {
            background: #7A4A85;
            transform: translateY(-1px);
        }

        .nav-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
            transform: none;
        }

        .slide-indicators {
            display: flex;
            gap: 0.5rem;
        }

        .indicator {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            border: none;
            background: #ddd;
            cursor: pointer;
            transition: all 0.3s ease;
        }

        .indicator.active {
            background: #8B5A96;
            transform: scale(1.2);
        }

        @media (max-width: 768px) {
            .container {
                margin: 0;
                border-radius: 0;
                min-height: 100vh;
            }

            .content-layout {
                grid-template-columns: 1fr;
                gap: 2rem;
            }

            .slide-title {
                font-size: 1.8rem;
            }

            .bullet-item {
                font-size: 0.95rem;
            }

            .navigation {
                padding: 1rem;
            }

            .nav-btn {
                padding: 0.6rem 1.2rem;
                font-size: 0.9rem;
            }
        }
        
        @media (max-width: 480px) {
            .slide-content {
                padding: 1rem;
            }

            .slide-title {
                font-size: 1.5rem;
                margin-bottom: 1.5rem;
            }

            .content-layout {
                gap: 1.5rem;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <header class="header">
            <h1 class="module-title">${escapeHtml(moduleTitle)}</h1>
            <div class="slide-counter">
                <span class="current-slide">1</span> / <span class="total-slides">${slides.length}</span>
            </div>
        </header>
        
        <main class="slides-container">
            ${slidesHTML}
        </main>
        
        <nav class="navigation">
            <button class="nav-btn prev-btn" onclick="previousSlide()" id="prevBtn">← Previous</button>
            <div class="slide-indicators">
                ${slides.map((_, index) => `<button class="indicator ${index === 0 ? "active" : ""}" onclick="goToSlide(${index})"></button>`).join("")}
            </div>
            <button class="nav-btn next-btn" onclick="nextSlide()" id="nextBtn">Next →</button>
        </nav>
    </div>

    <script>${scriptContent}</script>
</body>
</html>`
}

export class LMSv2HTMLGenerator {
  static generate(moduleTitle: string, slides: SlideContent[]): string {
    return generateLMSv2HTML(moduleTitle, slides, "")
  }
}

export class HTMLGenerator {
  static generate(moduleTitle: string, slides: SlideContent[], templateId: string): string {
    return generateLMSv2HTML(moduleTitle, slides, templateId)
  }
}
