interface BulletPoint {
  text: string
  imageUrl?: string
}

interface SlideContent {
  title: string
  bulletPoints: BulletPoint[]
  narratorNotes: string[]
  audioUrl?: string
  imageUrl?: string
  audioData?: { [noteIndex: number]: string }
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
  // This is the existing function for your "LMS v2" template. It remains untouched.
  const slidesHTML = slides
    .map((slide, index) => {
      const bulletPoints = Array.isArray(slide.bulletPoints) ? slide.bulletPoints : []
      const hasBulletPoints = bulletPoints.length > 0 && bulletPoints.some((p) => p.text.trim() !== "")
      const isTitleSlide = index === 0 && !hasBulletPoints

      return `
    <div class="slide ${index === 0 ? "active" : ""}" data-slide="${index}" data-main-image="${slide.imageUrl || ''}">
      <div class="slide-header">
        <div class="bank-logo">
          <div class="logo-icon">⭐</div>
          <span class="bank-name">Karnataka Bank</span>
        </div>
        <div class="accent-bar"></div>
      </div>
      <div class="slide-content ${isTitleSlide ? "title-slide" : ""}">
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        <div class="content-layout ${!hasBulletPoints ? "hidden" : ""}">
          <div class="text-content">
            ${
              hasBulletPoints
                ? `<div class="bullet-points">
                ${bulletPoints
                  .map((point, pointIndex) => {
                    const escapedPointText = escapeHtml(point.text)
                    const isNumbered = /^\d+\./.test(point.text.trim())
                    return `
                    <div class="bullet-item ${isNumbered ? "numbered" : "regular"}" 
                         data-point-index="${pointIndex}" 
                         data-image-url="${point.imageUrl || ''}"
                         style="opacity: 0; transform: translateY(20px); transition: all 0.6s ease; visibility: hidden;">
                      ${isNumbered ? `<span class="bullet-number">${pointIndex + 1}.</span>` : ""}
                      <span class="bullet-text">${escapedPointText}</span>
                    </div>`
                  })
                  .join("")}
              </div>`
                : ""
            }
          </div>
          <div class="image-section" id="image-section-${index}">
            ${
              slide.imageUrl
                ? `<img src="${slide.imageUrl}" alt="${escapeHtml(slide.title)}" class="slide-image" />`
                : `<div class="image-placeholder"><div class="placeholder-pattern"></div><div class="placeholder-text"><div>IMAGE</div><div>PLACEHOLDER</div></div></div>`
            }
          </div>
        </div>
      </div>
      ${
        slide.narratorNotes && slide.narratorNotes.length > 0
          ? `<div class="narrator-notes" style="display: none;">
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
            </div>`,
            )
            .join("")}
        </div>`
          : ""
      }
    </div>`
    })
    .join("")

  const scriptContent = `
        let currentSlideIndex = 0;
        const totalSlides = ${slides.length};
        let isPlaying = {};
        let currentSlideAudio = null;
        function updateMainImage(slideIndex, newImageUrl) {
            const imageSection = document.getElementById('image-section-' + slideIndex);
            if (!imageSection) return;
            const currentElement = imageSection.querySelector('.slide-image, .image-placeholder');
            let newElement;
            if (newImageUrl) {
                newElement = document.createElement('img');
                newElement.src = newImageUrl;
                newElement.alt = "Current topic";
                newElement.className = 'slide-image';
            } else {
                newElement = document.createElement('div');
                newElement.className = 'image-placeholder';
                newElement.innerHTML = \`<div class="placeholder-pattern"></div><div class="placeholder-text"><div>IMAGE</div><div>PLACEHOLDER</div></div>\`;
            }
            newElement.style.opacity = '0';
            imageSection.appendChild(newElement);
            setTimeout(() => {
                newElement.style.opacity = '1';
                if (currentElement) {
                    currentElement.style.opacity = '0';
                    setTimeout(() => {
                        if (currentElement.parentElement === imageSection) {
                            imageSection.removeChild(currentElement);
                        }
                    }, 500);
                }
            }, 10);
        }
        function stopAllNarration() {
            if (currentSlideAudio) {
                currentSlideAudio.pause();
                currentSlideAudio.currentTime = 0;
                currentSlideAudio.onended = null;
                currentSlideAudio.onerror = null;
                currentSlideAudio = null;
            }
            Object.keys(isPlaying).forEach(key => { isPlaying[key] = false; });
        }
        async function playNarrator(slideIndex) {
            const slide = document.querySelector('[data-slide="' + slideIndex + '"]');
            if (!slide) return;
            stopAllNarration();
            isPlaying[slideIndex] = true;
            const mainImageUrl = slide.getAttribute('data-main-image');
            updateMainImage(slideIndex, mainImageUrl);
            const allBulletPoints = slide.querySelectorAll('.bullet-item');
            allBulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
            const audioFiles = Array.from(slide.querySelectorAll('.note-audio'));
            if (audioFiles.length === 0) {
                isPlaying[slideIndex] = false;
                allBulletPoints.forEach(point => {
                    point.style.visibility = 'visible';
                    point.style.opacity = '1';
                    point.style.transform = 'translateY(0)';
                });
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
                    updateMainImage(slideIndex, mainImageUrl);
                    return;
                }
                const audio = audioFiles[currentIndex];
                currentSlideAudio = audio;
                const bulletPoint = slide.querySelector('[data-point-index="' + currentIndex + '"]');
                if (bulletPoint) {
                    bulletPoint.style.visibility = 'visible';
                    bulletPoint.style.opacity = '1';
                    bulletPoint.style.transform = 'translateY(0)';
                    const bulletImageUrl = bulletPoint.getAttribute('data-image-url');
                    if (bulletImageUrl) {
                        updateMainImage(slideIndex, bulletImageUrl);
                    }
                }
                audio.onended = () => { currentIndex++; setTimeout(playNext, 300); };
                audio.onerror = () => { console.error('Error playing audio for note:', currentIndex); currentIndex++; setTimeout(playNext, 100); };
                if (audio.src && audio.src.startsWith('data:audio/mp3;base64,')) {
                    audio.play().catch(error => { console.error('Error playing audio:', error); currentIndex++; setTimeout(playNext, 100); });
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
            const mainImageUrl = slide.getAttribute('data-main-image');
            updateMainImage(slideIndex, mainImageUrl);
            const bulletPoints = slide.querySelectorAll('.bullet-item');
            bulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
        }
        function updateSlideCounter() {
            const currentSlideEl = document.querySelector('.current-slide');
            if (currentSlideEl) currentSlideEl.textContent = currentSlideIndex + 1;
        }
        function updateIndicators() {
            document.querySelectorAll('.indicator').forEach((indicator, index) => { indicator.classList.toggle('active', index === currentSlideIndex); });
        }
        function updateNavButtons() {
            const prevBtn = document.getElementById('prevBtn');
            const nextBtn = document.getElementById('nextBtn');
            if (!prevBtn || !nextBtn) return;
            prevBtn.textContent = (currentSlideIndex === 0) ? '🔊 Start' : '← Previous';
            prevBtn.disabled = false;
            nextBtn.disabled = currentSlideIndex === totalSlides - 1;
        }
        function showSlide(index) {
            if (index < 0 || index >= totalSlides) return;
            stopAllNarration();
            document.querySelectorAll('.slide').forEach((slide, i) => { slide.classList.toggle('active', i === index); });
            currentSlideIndex = index;
            updateSlideCounter();
            updateIndicators();
            updateNavButtons();
            resetSlideAnimation(index);
            setTimeout(() => { playNarrator(index); }, 500);
        }
        function nextSlide() { if (currentSlideIndex < totalSlides - 1) showSlide(currentSlideIndex + 1); }
        function previousSlide() {
            if (currentSlideIndex > 0) showSlide(currentSlideIndex - 1);
            else playNarrator(0);
        }
        function goToSlide(index) { if (index !== currentSlideIndex) showSlide(index); }
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextSlide(); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); previousSlide(); }
        });
        document.addEventListener('DOMContentLoaded', () => { updateNavButtons(); });
    `

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(moduleTitle)}</title><style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Arial', sans-serif; background: #f5f5f5; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
        .container { background: white; border-radius: 0; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1); width: 100%; max-width: 1200px; min-height: 700px; overflow: hidden; position: relative; }
        .header { background: white; color: #333; padding: 1rem 2rem; text-align: center; border-bottom: 1px solid #e0e0e0; }
        .module-title { font-size: 1.8rem; font-weight: 600; margin-bottom: 0.5rem; color: #333; }
        .slide-counter { font-size: 1rem; color: #666; }
        .slides-container { position: relative; height: 500px; overflow: hidden; }
        .slide { position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0; transform: translateX(100%); transition: all 0.5s ease-in-out; background: white; padding-bottom: 50px; }
        .slide.active { opacity: 1; transform: translateX(0); }
        .slide-header { display: flex; align-items: center; justify-content: space-between; padding: 1rem 2rem; background: white; border-bottom: 1px solid #e0e0e0; }
        .bank-logo { display: flex; align-items: center; gap: 0.5rem; color: #8B5A96; font-weight: 600; }
        .logo-icon { font-size: 1.2rem; } .bank-name { font-size: 1rem; }
        .accent-bar { width: 60px; height: 40px; background: linear-gradient(135deg, #8B5A96 0%, #C75B9B 100%); border-radius: 4px; }
        .slide-content { padding: 2rem; height: calc(100% - 80px); display: flex; flex-direction: column; }
        .slide-content.title-slide { display: flex; align-items: center; justify-content: center; text-align: center; }
        .slide-content.title-slide .slide-title { font-size: 2.8rem; margin-bottom: 0; }
        .content-layout.hidden { display: none; }
        .slide-title { font-size: 2.2rem; font-weight: 600; color: #8B5A96; margin-bottom: 2rem; line-height: 1.2; }
        .content-layout { display: grid; grid-template-columns: 2fr 1fr; gap: 3rem; flex: 1; align-items: start; }
        .text-content { display: flex; flex-direction: column; justify-content: flex-start; height: 100%; }
        .bullet-points { display: flex; flex-direction: column; gap: 1rem; }
        .bullet-item { display: flex; align-items: flex-start; gap: 0.75rem; line-height: 1.6; font-size: 1rem; color: #333; }
        .bullet-item.numbered { font-weight: 500; }
        .bullet-number { font-weight: 700; color: #8B5A96; min-width: 1.5rem; }
        .bullet-text { flex: 1; word-wrap: break-word; overflow-wrap: break-word; hyphens: auto; }
        .bullet-item.regular::before { content: '•'; color: #8B5A96; font-weight: bold; font-size: 1.2rem; min-width: 1rem; }
        .image-section { position: relative; height: 300px; background: #f8f9fa; border-radius: 8px; overflow: hidden; }
        .slide-image, .image-placeholder { position: absolute; top: 0; left: 0; width: 100%; height: 100%; transition: opacity 0.5s ease-in-out; }
        .slide-image { object-fit: contain; }
        .image-placeholder { border: 2px dashed #ddd; display: flex; align-items: center; justify-content: center; }
        .placeholder-pattern { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: repeating-linear-gradient(45deg, #f0f0f0, #f0f0f0 10px, #f8f8f8 10px, #f8f8f8 20px); border-radius: 6px; opacity: 0.5; }
        .placeholder-text { text-align: center; color: #999; font-weight: 600; font-size: 0.9rem; z-index: 1; }
        .navigation { display: flex; align-items: center; justify-content: space-between; padding: 1.5rem 2rem; background: #f8f9fa; border-top: 1px solid #e0e0e0; }
        .nav-btn { background: #8B5A96; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 6px; cursor: pointer; font-size: 1rem; font-weight: 500; transition: all 0.3s ease; }
        .nav-btn:hover { background: #7A4A85; transform: translateY(-1px); }
        .nav-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .slide-indicators { display: flex; gap: 0.5rem; }
        .indicator { width: 12px; height: 12px; border-radius: 50%; border: none; background: #ddd; cursor: pointer; transition: all 0.3s ease; }
        .indicator.active { background: #8B5A96; transform: scale(1.2); }
        @media (max-width: 768px) { .container { margin: 0; border-radius: 0; min-height: 100vh; } .content-layout { grid-template-columns: 1fr; gap: 2rem; } .slide-title { font-size: 1.8rem; } .bullet-item { font-size: 0.95rem; } .navigation { padding: 1rem; } .nav-btn { padding: 0.6rem 1.2rem; font-size: 0.9rem; } }
        @media (max-width: 480px) { .slide-content { padding: 1rem; } .slide-title { font-size: 1.5rem; margin-bottom: 1.5rem; } .content-layout { gap: 1.5rem; } }
    </style></head><body><div class="container"><header class="header"><h1 class="module-title">${escapeHtml(moduleTitle)}</h1><div class="slide-counter"><span class="current-slide">1</span> / <span class="total-slides">${slides.length}</span></div></header><main class="slides-container">${slidesHTML}</main><nav class="navigation"><button class="nav-btn prev-btn" onclick="previousSlide()" id="prevBtn">← Previous</button><div class="slide-indicators">${slides.map((_, index) => `<button class="indicator ${index === 0 ? "active" : ""}" onclick="goToSlide(${index})"></button>`).join("")}</div><button class="nav-btn next-btn" onclick="nextSlide()" id="nextBtn">Next →</button></nav></div><script>${scriptContent}</script></body></html>`
}

// --- NEW FUNCTION for Template Two ---
// --- FUNCTION for Template Two ---
const generateTemplateTwoHTML = (moduleTitle: string, slides: SlideContent[]): string => {
    const slidesHTML = slides.map((slide, index) => {
        const bulletPoints = Array.isArray(slide.bulletPoints) ? slide.bulletPoints : [];
        const hasBulletPoints = bulletPoints.length > 0 && bulletPoints.some(p => p.text.trim() !== '');
        const isTitleSlide = index === 0 && !hasBulletPoints;
        const layoutClass = index % 2 === 0 ? 'layout-image-right' : 'layout-image-left';

        return `
    <div class="slide ${index === 0 ? "active" : ""}" data-slide="${index}" data-main-image="${slide.imageUrl || ''}">
        <!-- Decorative Elements -->
        <div class="deco deco-sparkle-1">✨</div>
        <div class="deco deco-sparkle-2">✨</div>

        <div class="slide-content ${isTitleSlide ? "title-slide" : ""} ${layoutClass}">
            <div class="text-content">
                <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
                ${hasBulletPoints ? `
                <div class="bullet-points">
                    ${bulletPoints.map((point, pointIndex) => `
                        <div class="bullet-item" 
                             data-point-index="${pointIndex}" 
                             data-image-url="${point.imageUrl || ''}"
                             style="opacity: 0; transform: translateY(20px); transition: all 0.6s ease; visibility: hidden;">
                            <span class="bullet-icon">✦</span>
                            <span class="bullet-text">${escapeHtml(point.text)}</span>
                        </div>
                    `).join('')}
                </div>
                ` : ''}
            </div>
            <div class="image-section" id="image-section-${index}">
                <div class="image-wrapper">
                    ${slide.imageUrl
                        ? `<img src="${slide.imageUrl}" alt="${escapeHtml(slide.title)}" class="slide-image" />`
                        : `<div class="image-placeholder"><span>Image</span></div>`
                    }
                </div>
            </div>
        </div>
        ${slide.narratorNotes && slide.narratorNotes.length > 0
            ? `<div class="narrator-notes" style="display: none;">
                ${slide.narratorNotes.map((note, noteIndex) => `
                    <div class="narrator-note" data-note-index="${noteIndex}">
                        <span class="note-text">${escapeHtml(note)}</span>
                        <audio class="note-audio" preload="metadata" ${slide.audioData && slide.audioData[noteIndex] ? `src="${slide.audioData[noteIndex]}"` : `data-note-text="${escapeHtml(note)}"`}></audio>
                    </div>
                `).join('')}
            </div>`
            : ''
        }
    </div>`;
    }).join('');

    const scriptContent = `
        let currentSlideIndex = 0;
        const totalSlides = ${slides.length};
        let isPlaying = {};
        let currentSlideAudio = null;
        function updateMainImage(slideIndex, newImageUrl) {
            const imageSection = document.getElementById('image-section-' + slideIndex);
            if (!imageSection) return;
            const imageWrapper = imageSection.querySelector('.image-wrapper');
            const currentElement = imageWrapper.querySelector('.slide-image, .image-placeholder');
            let newElement;
            if (newImageUrl) {
                newElement = document.createElement('img');
                newElement.src = newImageUrl;
                newElement.alt = "Current topic";
                newElement.className = 'slide-image';
            } else {
                newElement = document.createElement('div');
                newElement.className = 'image-placeholder';
                newElement.innerHTML = '<span>Image</span>';
            }
            newElement.style.opacity = '0';
            imageWrapper.appendChild(newElement);
            setTimeout(() => {
                newElement.style.opacity = '1';
                if (currentElement) {
                    currentElement.style.opacity = '0';
                    setTimeout(() => {
                        if (currentElement.parentElement === imageWrapper) {
                            imageWrapper.removeChild(currentElement);
                        }
                    }, 500);
                }
            }, 10);
        }
        function stopAllNarration() {
            if (currentSlideAudio) {
                currentSlideAudio.pause();
                currentSlideAudio.currentTime = 0;
                currentSlideAudio.onended = null;
                currentSlideAudio.onerror = null;
                currentSlideAudio = null;
            }
            Object.keys(isPlaying).forEach(key => { isPlaying[key] = false; });
        }
        async function playNarrator(slideIndex) {
            const slide = document.querySelector('[data-slide="' + slideIndex + '"]');
            if (!slide) return;
            stopAllNarration();
            isPlaying[slideIndex] = true;
            const mainImageUrl = slide.getAttribute('data-main-image');
            updateMainImage(slideIndex, mainImageUrl);
            const allBulletPoints = slide.querySelectorAll('.bullet-item');
            allBulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
            const audioFiles = Array.from(slide.querySelectorAll('.note-audio'));
            if (audioFiles.length === 0) {
                isPlaying[slideIndex] = false;
                allBulletPoints.forEach(point => {
                    point.style.visibility = 'visible';
                    point.style.opacity = '1';
                    point.style.transform = 'translateY(0)';
                });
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
                    updateMainImage(slideIndex, mainImageUrl);
                    return;
                }
                const audio = audioFiles[currentIndex];
                currentSlideAudio = audio;
                const bulletPoint = slide.querySelector('[data-point-index="' + currentIndex + '"]');
                if (bulletPoint) {
                    bulletPoint.style.visibility = 'visible';
                    bulletPoint.style.opacity = '1';
                    bulletPoint.style.transform = 'translateY(0)';
                    const bulletImageUrl = bulletPoint.getAttribute('data-image-url');
                    if (bulletImageUrl) {
                        updateMainImage(slideIndex, bulletImageUrl);
                    }
                }
                audio.onended = () => { currentIndex++; setTimeout(playNext, 300); };
                audio.onerror = () => { console.error('Error playing audio for note:', currentIndex); currentIndex++; setTimeout(playNext, 100); };
                if (audio.src && audio.src.startsWith('data:audio/mp3;base64,')) {
                    audio.play().catch(error => { console.error('Error playing audio:', error); currentIndex++; setTimeout(playNext, 100); });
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
            const mainImageUrl = slide.getAttribute('data-main-image');
            updateMainImage(slideIndex, mainImageUrl);
            const bulletPoints = slide.querySelectorAll('.bullet-item');
            bulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
        }
        function updateSlideCounter() {
            const currentSlideEl = document.querySelector('.current-slide');
            if (currentSlideEl) currentSlideEl.textContent = currentSlideIndex + 1;
        }
        function updateIndicators() {
            document.querySelectorAll('.indicator').forEach((indicator, index) => { indicator.classList.toggle('active', index === currentSlideIndex); });
        }
        function updateNavButtons() {
            const prevBtn = document.getElementById('prevBtn');
            const nextBtn = document.getElementById('nextBtn');
            if (!prevBtn || !nextBtn) return;
            prevBtn.textContent = (currentSlideIndex === 0) ? '🔊 Start' : '← Previous';
            prevBtn.disabled = false;
            nextBtn.disabled = currentSlideIndex === totalSlides - 1;
        }
        function showSlide(index) {
            if (index < 0 || index >= totalSlides) return;
            stopAllNarration();
            document.querySelectorAll('.slide').forEach((slide, i) => { slide.classList.toggle('active', i === index); });
            currentSlideIndex = index;
            updateSlideCounter();
            updateIndicators();
            updateNavButtons();
            resetSlideAnimation(index);
            setTimeout(() => { playNarrator(index); }, 500);
        }
        function nextSlide() { if (currentSlideIndex < totalSlides - 1) showSlide(currentSlideIndex + 1); }
        function previousSlide() {
            if (currentSlideIndex > 0) showSlide(currentSlideIndex - 1);
            else playNarrator(0);
        }
        function goToSlide(index) { if (index !== currentSlideIndex) showSlide(index); }
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextSlide(); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); previousSlide(); }
        });
        document.addEventListener('DOMContentLoaded', () => { updateNavButtons(); });
    `;

    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(moduleTitle)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;700&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Poppins', sans-serif;
            background-color: #A162F7;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        .container {
            background-color: #F5F3ED;
            width: 100%;
            max-width: 1200px;
            min-height: 700px;
            border: 4px solid #000000;
            border-radius: 12px;
            box-shadow: 10px 10px 0px #000000;
            overflow: hidden;
            position: relative;
            display: flex;
            flex-direction: column;
        }
        .header {
            padding: 1rem 2rem;
            text-align: center;
            border-bottom: 3px solid #000000;
            flex-shrink: 0;
        }
        .module-title { font-size: 1.5rem; font-weight: 700; }
        .slides-container { position: relative; flex-grow: 1; overflow: hidden; }
        .slide {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            opacity: 0; transform: scale(0.95);
            transition: opacity 0.5s ease-in-out, transform 0.5s ease-in-out;
            padding: 2rem 3rem;
        }
        .slide.active { opacity: 1; transform: scale(1); }
        .slide-content { display: flex; align-items: center; justify-content: space-between; gap: 3rem; width: 100%; height: 100%; }
        .slide-content.layout-image-left { flex-direction: row-reverse; }
        .text-content { flex: 1; max-width: 50%; }
        .slide-title { font-size: 3rem; font-weight: 700; color: #000; margin-bottom: 2rem; line-height: 1.2; }
        .bullet-points { display: flex; flex-direction: column; gap: 1.2rem; }
        .bullet-item { display: flex; align-items: flex-start; gap: 0.75rem; font-size: 1.1rem; }
        .bullet-icon { color: #A162F7; font-weight: 700; font-size: 1.2rem; }
        .image-section { flex: 1; display: flex; align-items: center; justify-content: center; height: 100%; max-width: 45%; }
        .image-wrapper {
            position: relative;
            width: 100%;
            aspect-ratio: 4 / 3;
            max-height: 400px;
        }
        .image-wrapper::before {
            content: '';
            position: absolute;
            top: -15px; left: -15px; right: -15px; bottom: -15px;
            background-color: #A162F7;
            border: 3px solid #000;
            border-radius: 10px;
            z-index: 0;
        }
        .slide-image, .image-placeholder {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            border: 3px solid #000; border-radius: 8px;
            transition: opacity 0.5s ease-in-out;
            z-index: 1;
        }
        
        /* --- CSS FIX IS HERE --- */
        .slide-image {
            object-fit: contain; /* This will fit the image perfectly */
            background-color: #f0eada; /* Adds a nice background for letterboxing */
        }
        /* --- END OF FIX --- */

        .image-placeholder { background-color: #f0eada; display: flex; align-items: center; justify-content: center; font-weight: 700; }
        .navigation {
            display: flex; align-items: center; justify-content: space-between;
            padding: 1.5rem 2rem; border-top: 3px solid #000; flex-shrink: 0;
        }
        .nav-btn {
            background-color: #D4FF59;
            color: #000; border: 3px solid #000;
            padding: 0.75rem 1.5rem; border-radius: 8px;
            cursor: pointer; font-size: 1rem; font-weight: 700;
            transition: all 0.2s ease;
            box-shadow: 5px 5px 0px #000;
        }
        .nav-btn:hover { transform: translate(2px, 2px); box-shadow: 3px 3px 0px #000; }
        .nav-btn:active { transform: translate(5px, 5px); box-shadow: 0px 0px 0px #000; }
        .nav-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: 5px 5px 0px rgba(0,0,0,0.5); }
        .slide-counter { font-size: 1rem; font-weight: 700; }
        .deco { position: absolute; font-size: 2rem; color: #000; z-index: 10; opacity: 0.5; }
        .deco-sparkle-1 { top: 15%; right: 5%; transform: rotate(15deg); font-size: 3rem; color: #D4FF59; }
        .deco-sparkle-2 { bottom: 10%; left: 3%; transform: rotate(-15deg); }
        @media (max-width: 768px) {
            .slide-content { flex-direction: column !important; text-align: center; }
            .text-content, .image-section { max-width: 100%; }
            .slide-title { font-size: 2rem; }
            .image-wrapper { max-height: 250px; }
            .navigation { padding: 1rem; }
            .nav-btn { padding: 0.5rem 1rem; font-size: 0.9rem; }
        }
    </style></head><body><div class="container"><header class="header"><h1 class="module-title">${escapeHtml(moduleTitle)}</h1></header><main class="slides-container">${slidesHTML}</main><nav class="navigation"><button class="nav-btn prev-btn" onclick="previousSlide()" id="prevBtn">← Previous</button><div class="slide-counter"><span class="current-slide">1</span> / <span class="total-slides">${slides.length}</span></div><button class="nav-btn next-btn" onclick="nextSlide()" id="nextBtn">Next →</button></nav></div><script>${scriptContent}</script></body></html>`;
}

const generateTemplateThreeHTML = (moduleTitle: string, slides: SlideContent[]): string => {
    const slidesHTML = slides.map((slide, index) => {
        const bulletPoints = Array.isArray(slide.bulletPoints) ? slide.bulletPoints : [];
        const hasBulletPoints = bulletPoints.length > 0 && bulletPoints.some(p => p.text.trim() !== '');
        const isTitleSlide = index === 0 && !hasBulletPoints;
        const layoutClass = index % 2 === 0 ? 'layout-image-right' : 'layout-image-left';

        return `
    <div class="slide ${index === 0 ? "active" : ""}" data-slide="${index}" data-main-image="${slide.imageUrl || ''}">
        <div class="slide-background-shape"></div>
        <div class="slide-content ${isTitleSlide ? "title-slide" : ""} ${layoutClass}">
            <div class="text-content">
                <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
                ${hasBulletPoints ? `
                <div class="bullet-points">
                    ${bulletPoints.map((point, pointIndex) => `
                        <div class="bullet-item" 
                             data-point-index="${pointIndex}" 
                             data-image-url="${point.imageUrl || ''}"
                             style="opacity: 0; transform: translateY(20px); transition: all 0.6s ease; visibility: hidden;">
                            <span class="bullet-icon">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" /></svg>
                            </span>
                            <span class="bullet-text">${escapeHtml(point.text)}</span>
                        </div>
                    `).join('')}
                </div>
                ` : ''}
            </div>
            <div class="image-section" id="image-section-${index}">
                 ${slide.imageUrl
                    ? `<img src="${slide.imageUrl}" alt="${escapeHtml(slide.title)}" class="slide-image" />`
                    : `<div class="image-placeholder"><span>3D Illustration</span></div>`
                 }
            </div>
        </div>
        ${slide.narratorNotes && slide.narratorNotes.length > 0
            ? `<div class="narrator-notes" style="display: none;">
                ${slide.narratorNotes.map((note, noteIndex) => `
                    <div class="narrator-note" data-note-index="${noteIndex}">
                        <span class="note-text">${escapeHtml(note)}</span>
                        <audio class="note-audio" preload="metadata" ${slide.audioData && slide.audioData[noteIndex] ? `src="${slide.audioData[noteIndex]}"` : `data-note-text="${escapeHtml(note)}"`}></audio>
                    </div>
                `).join('')}
            </div>`
            : ''
        }
    </div>`;
    }).join('');

    const scriptContent = `
        let currentSlideIndex = 0;
        const totalSlides = ${slides.length};
        let isPlaying = {};
        let currentSlideAudio = null;

        function updateProgressBar() {
            const progressBar = document.getElementById('progress-bar');
            if (progressBar) {
                const progress = totalSlides > 1 ? (currentSlideIndex / (totalSlides - 1)) * 100 : 100;
                progressBar.style.width = progress + '%';
            }
        }

        function updateMainImage(slideIndex, newImageUrl) {
            const imageSection = document.getElementById('image-section-' + slideIndex);
            if (!imageSection) return;
            const currentElement = imageSection.querySelector('.slide-image, .image-placeholder');
            let newElement;
            if (newImageUrl) {
                newElement = document.createElement('img');
                newElement.src = newImageUrl;
                newElement.alt = "Current topic";
                newElement.className = 'slide-image';
            } else {
                newElement = document.createElement('div');
                newElement.className = 'image-placeholder';
                newElement.innerHTML = '<span>3D Illustration</span>';
            }
            newElement.style.opacity = '0';
            imageSection.appendChild(newElement);
            setTimeout(() => {
                newElement.style.opacity = '1';
                if (currentElement) {
                    currentElement.style.opacity = '0';
                    setTimeout(() => {
                        if (currentElement.parentElement === imageSection) {
                            imageSection.removeChild(currentElement);
                        }
                    }, 500);
                }
            }, 10);
        }
        function stopAllNarration() {
            if (currentSlideAudio) {
                currentSlideAudio.pause();
                currentSlideAudio.currentTime = 0;
                currentSlideAudio.onended = null;
                currentSlideAudio.onerror = null;
                currentSlideAudio = null;
            }
            Object.keys(isPlaying).forEach(key => { isPlaying[key] = false; });
        }
        async function playNarrator(slideIndex) {
            const slide = document.querySelector('[data-slide="' + slideIndex + '"]');
            if (!slide) return;
            stopAllNarration();
            isPlaying[slideIndex] = true;
            const mainImageUrl = slide.getAttribute('data-main-image');
            updateMainImage(slideIndex, mainImageUrl);
            const allBulletPoints = slide.querySelectorAll('.bullet-item');
            allBulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
            const audioFiles = Array.from(slide.querySelectorAll('.note-audio'));
            if (audioFiles.length === 0) {
                isPlaying[slideIndex] = false;
                allBulletPoints.forEach(point => {
                    point.style.visibility = 'visible';
                    point.style.opacity = '1';
                    point.style.transform = 'translateY(0)';
                });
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
                    updateMainImage(slideIndex, mainImageUrl);
                    return;
                }
                const audio = audioFiles[currentIndex];
                currentSlideAudio = audio;
                const bulletPoint = slide.querySelector('[data-point-index="' + currentIndex + '"]');
                if (bulletPoint) {
                    bulletPoint.style.visibility = 'visible';
                    bulletPoint.style.opacity = '1';
                    bulletPoint.style.transform = 'translateY(0)';
                    const bulletImageUrl = bulletPoint.getAttribute('data-image-url');
                    if (bulletImageUrl) {
                        updateMainImage(slideIndex, bulletImageUrl);
                    }
                }
                audio.onended = () => { currentIndex++; setTimeout(playNext, 300); };
                audio.onerror = () => { console.error('Error playing audio for note:', currentIndex); currentIndex++; setTimeout(playNext, 100); };
                if (audio.src && audio.src.startsWith('data:audio/mp3;base64,')) {
                    audio.play().catch(error => { console.error('Error playing audio:', error); currentIndex++; setTimeout(playNext, 100); });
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
            const mainImageUrl = slide.getAttribute('data-main-image');
            updateMainImage(slideIndex, mainImageUrl);
            const bulletPoints = slide.querySelectorAll('.bullet-item');
            bulletPoints.forEach(point => {
                point.style.opacity = '0';
                point.style.transform = 'translateY(20px)';
                point.style.visibility = 'hidden';
            });
        }
        function updateNavButtons() {
            const prevBtn = document.getElementById('prevBtn');
            const nextBtn = document.getElementById('nextBtn');
            if (!prevBtn || !nextBtn) return;
            prevBtn.textContent = (currentSlideIndex === 0) ? '🔊 Start' : '← Previous';
            prevBtn.disabled = false;
            nextBtn.disabled = currentSlideIndex === totalSlides - 1;
        }
        function showSlide(index) {
            if (index < 0 || index >= totalSlides) return;
            stopAllNarration();
            document.querySelectorAll('.slide').forEach((slide, i) => { slide.classList.toggle('active', i === index); });
            currentSlideIndex = index;
            updateNavButtons();
            resetSlideAnimation(index);
            updateProgressBar();
            setTimeout(() => { playNarrator(index); }, 500);
        }
        function nextSlide() { if (currentSlideIndex < totalSlides - 1) showSlide(currentSlideIndex + 1); }
        function previousSlide() {
            if (currentSlideIndex > 0) showSlide(currentSlideIndex - 1);
            else playNarrator(0);
        }
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nextSlide(); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); previousSlide(); }
        });
        document.addEventListener('DOMContentLoaded', () => { 
            updateNavButtons();
            updateProgressBar(); 
        });
    `;

    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(moduleTitle)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap" rel="stylesheet">
    <style>
        :root {
            --brand-blue: #4A55E1;
            --brand-blue-light: #8A92F5;
            --background-blue: #F0F5FF;
            --text-dark: #1A202C;
            --text-light: #718096;
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Inter', sans-serif;
            background-color: var(--brand-blue-light);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        .container {
            background-color: #FFFFFF;
            width: 100%;
            max-width: 1200px;
            min-height: 700px;
            border-radius: 24px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
            overflow: hidden;
            position: relative;
            display: flex;
            flex-direction: column;
        }
        .header {
            padding: 1rem 2.5rem;
            text-align: center;
            flex-shrink: 0;
            background-color: var(--background-blue);
        }
        .module-title { font-size: 1.25rem; font-weight: 700; color: var(--text-dark); }
        .slides-container { position: relative; flex-grow: 1; overflow: hidden; }
        .slide {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            opacity: 0; transform: scale(0.98);
            transition: opacity 0.4s ease-in-out, transform 0.4s ease-in-out;
            padding: 2.5rem 3.5rem;
            background-color: #FFFFFF;
        }
        .slide.active { opacity: 1; transform: scale(1); }
        .slide-background-shape {
            position: absolute;
            bottom: -150px;
            left: 50%;
            width: 800px;
            height: 400px;
            background-color: var(--background-blue);
            border-radius: 50%;
            transform: translateX(-50%);
            z-index: 0;
        }
        .slide-content { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 4rem; width: 100%; height: 100%; }
        .slide-content.layout-image-left { flex-direction: row-reverse; }
        .text-content { flex: 1; max-width: 50%; }
        .slide-title { font-size: 3.5rem; font-weight: 700; color: var(--text-dark); margin-bottom: 2rem; line-height: 1.1; }
        .bullet-points { display: flex; flex-direction: column; gap: 1.5rem; }
        .bullet-item { display: flex; align-items: flex-start; gap: 1rem; font-size: 1.1rem; color: var(--text-light); }
        .bullet-icon { color: var(--brand-blue); flex-shrink: 0; width: 24px; height: 24px; }
        .image-section { flex: 1; display: flex; align-items: center; justify-content: center; height: 100%; max-width: 45%; position: relative; }
        .slide-image, .image-placeholder {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            border-radius: 16px;
            transition: opacity 0.5s ease-in-out;
        }
        .slide-image { object-fit: contain; }
        .image-placeholder { background-color: #E2E8F0; display: flex; align-items: center; justify-content: center; font-weight: 700; color: var(--text-light); }
        .navigation {
            display: flex; align-items: center; justify-content: space-between;
            padding: 1.5rem 2.5rem; flex-shrink: 0;
            background-color: var(--background-blue);
        }
        .nav-btn {
            background-color: var(--brand-blue);
            color: #fff; border: none;
            padding: 0.75rem 1.5rem; border-radius: 8px;
            cursor: pointer; font-size: 1rem; font-weight: 700;
            transition: background-color 0.2s ease;
        }
        .nav-btn:hover { background-color: #434190; }
        .nav-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .progress-bar-container {
            flex-grow: 1;
            height: 8px;
            background-color: #E2E8F0;
            border-radius: 4px;
            margin: 0 2rem;
            overflow: hidden;
        }
        .progress-bar {
            width: 0%;
            height: 100%;
            background-color: var(--brand-blue);
            border-radius: 4px;
            transition: width 0.5s ease;
        }
        @media (max-width: 768px) {
            .slide-content { flex-direction: column !important; text-align: center; }
            .text-content, .image-section { max-width: 100%; }
            .slide-title { font-size: 2.5rem; }
        }
    </style></head><body><div class="container"><header class="header"><h1 class="module-title">${escapeHtml(moduleTitle)}</h1></header><main class="slides-container">${slidesHTML}</main><nav class="navigation"><button class="nav-btn prev-btn" onclick="previousSlide()" id="prevBtn">← Previous</button><div class="progress-bar-container"><div id="progress-bar" class="progress-bar"></div></div><button class="nav-btn next-btn" onclick="nextSlide()" id="nextBtn">Next →</button></nav></div><script>${scriptContent}</script></body></html>`;
}

export class HTMLGenerator {
  static generate(moduleTitle: string, slides: SlideContent[], templateId: string): string {
    switch (templateId) {
      case "template-two":
        return generateTemplateTwoHTML(moduleTitle, slides);
      // ADD THE NEW CASE FOR TEMPLATE THREE
      case "template-three":
        return generateTemplateThreeHTML(moduleTitle, slides);
      default:
        return generateLMSv2HTML(moduleTitle, slides, templateId)
        }
  }
}