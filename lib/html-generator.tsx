interface SlideContent {
  title: string
  bulletPoints: string[]
  narratorNotes: string[] // Changed from string to string[]
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const generateModernSlidesHTML = (moduleTitle: string, slides: SlideContent[]): string => {
  const slidesHTML = slides
    .map(
      (slide, index) => `
    <div class="slide ${index === 0 ? "active" : ""}" data-slide="${index}">
      <div class="slide-content">
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        <ul class="bullet-points">
          ${slide.bulletPoints.map((point, pointIndex) => `<li class="bullet-point" data-point-index="${pointIndex}" style="opacity: 0; transform: translateY(20px); transition: all 0.6s ease; visibility: hidden;">${escapeHtml(point)}</li>`).join("")}
        </ul>
        ${
          slide.narratorNotes && slide.narratorNotes.length > 0
            ? `
          <div class="narrator-controls">
            <button class="narrator-btn" onclick="playNarrator(${index})" data-slide="${index}">
              <span class="play-icon">▶</span>
              <span class="pause-icon" style="display: none;">⏸</span>
              Play Narration
            </button>
          </div>
          <div class="narrator-notes" style="display: none;">
            ${slide.narratorNotes
              .map(
                (note, noteIndex) => `
              <div class="narrator-note" data-note-index="${noteIndex}">
                <span class="note-text">${escapeHtml(note)}</span>
                <audio class="note-audio" preload="none"></audio>
              </div>
            `,
              )
              .join("")}
          </div>
        `
            : ""
        }
      </div>
    </div>
  `,
    )
    .join("")

  const narratorScript = `
    let currentAudios = {};
    let isPlaying = {};
    let currentSlideAudio = null;

    async function generateAudioForSlide(slideIndex) {
      const slide = document.querySelector(\`[data-slide="\${slideIndex}"]\`);
      const narratorNotes = Array.from(slide.querySelectorAll('.narrator-note .note-text')).map(el => el.textContent);
      
      if (narratorNotes.length === 0) return [];

      try {
        const response = await fetch('/api/generate-voice-multiple', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            narratorNotes: narratorNotes,
            slideIndex: slideIndex
          })
        });

        const data = await response.json();
        if (data.success && data.audioFiles) {
          // Store audio URLs in the audio elements
          data.audioFiles.forEach((audioData, index) => {
            if (audioData && audioData.audioUrl) {
              const audioElement = slide.querySelector(\`[data-note-index="\${index}"] .note-audio\`);
              if (audioElement) {
                audioElement.src = audioData.audioUrl;
              }
            }
          });
          return data.audioFiles;
        }
      } catch (error) {
        console.error('Error generating audio:', error);
      }
      return [];
    }

    async function playNarrator(slideIndex) {
      const btn = document.querySelector(\`[data-slide="\${slideIndex}"].narrator-btn\`);
      const playIcon = btn.querySelector('.play-icon');
      const pauseIcon = btn.querySelector('.pause-icon');
      const slide = document.querySelector(\`[data-slide="\${slideIndex}"]\`);

      if (isPlaying[slideIndex]) {
        // Stop current playback
        if (currentSlideAudio) {
          currentSlideAudio.pause();
          currentSlideAudio = null;
        }
        isPlaying[slideIndex] = false;
        playIcon.style.display = 'inline';
        pauseIcon.style.display = 'none';
        btn.innerHTML = '<span class="play-icon">▶</span> Play Narration';
        return;
      }

      const allBulletPoints = slide.querySelectorAll('.bullet-point');
      allBulletPoints.forEach(point => {
        point.style.opacity = '0';
        point.style.transform = 'translateY(20px)';
        point.style.visibility = 'hidden';
      });

      // Generate audio if not already generated
      const audioElements = slide.querySelectorAll('.note-audio');
      const hasAudio = Array.from(audioElements).some(audio => audio.src);
      
      if (!hasAudio) {
        btn.innerHTML = 'Generating Audio...';
        btn.disabled = true;
        await generateAudioForSlide(slideIndex);
        btn.disabled = false;
      }

      // Play audio files sequentially
      const audioFiles = Array.from(slide.querySelectorAll('.note-audio')).filter(audio => audio.src);
      
      if (audioFiles.length === 0) {
        alert('No audio files available for this slide.');
        return;
      }

      isPlaying[slideIndex] = true;
      playIcon.style.display = 'none';
      pauseIcon.style.display = 'inline';
      btn.innerHTML = '<span class="pause-icon">⏸</span> Pause Narration';

      let currentIndex = 0;

      function playNext() {
        if (currentIndex >= audioFiles.length || !isPlaying[slideIndex]) {
          // Finished playing all audio files
          isPlaying[slideIndex] = false;
          playIcon.style.display = 'inline';
          pauseIcon.style.display = 'none';
          btn.innerHTML = '<span class="play-icon">▶</span> Play Narration';
          currentSlideAudio = null;
          return;
        }

        const audio = audioFiles[currentIndex];
        currentSlideAudio = audio;
        
        const bulletPoint = slide.querySelector(\`[data-point-index="\${currentIndex}"]\`);
        if (bulletPoint) {
          bulletPoint.style.visibility = 'visible';
          bulletPoint.style.opacity = '1';
          bulletPoint.style.transform = 'translateY(0)';
          console.log('[v0] Showing bullet point:', currentIndex);
        }
        
        audio.onended = () => {
          console.log('[v0] Audio ended for bullet point:', currentIndex);
          currentIndex++;
          setTimeout(playNext, 150);
        };

        audio.onerror = () => {
          console.error('Error playing audio file:', currentIndex);
          currentIndex++;
          setTimeout(playNext, 100);
        };

        audio.onloadeddata = () => {
          console.log('[v0] Audio loaded for bullet point:', currentIndex);
        };

        audio.ontimeupdate = () => {
          if (bulletPoint && audio.currentTime > 0) {
            bulletPoint.style.visibility = 'visible';
            bulletPoint.style.opacity = '1';
            bulletPoint.style.transform = 'translateY(0)';
          }
        };

        console.log('[v0] Starting audio for bullet point:', currentIndex);
        audio.play().catch(error => {
          console.error('Error playing audio:', error);
          currentIndex++;
          setTimeout(playNext, 100);
        });
      }

      playNext();
    }

    function resetSlideAnimation(slideIndex) {
      const slide = document.querySelector(\`[data-slide="\${slideIndex}"]\`);
      const bulletPoints = slide.querySelectorAll('.bullet-point');
      bulletPoints.forEach(point => {
        point.style.opacity = '0';
        point.style.transform = 'translateY(20px)';
        point.style.visibility = 'hidden';
      });
    }
  `

  return `
<!DOCTYPE html>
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
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .container {
            background: white;
            border-radius: 20px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.1);
            width: 90%;
            max-width: 800px;
            overflow: hidden;
            position: relative;
        }

        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 2rem;
            text-align: center;
        }

        .module-title {
            font-size: 2rem;
            font-weight: 700;
            margin-bottom: 0.5rem;
        }

        .slide-counter {
            font-size: 1rem;
            opacity: 0.9;
        }

        .slides-container {
            position: relative;
            height: 400px;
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
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .slide.active {
            opacity: 1;
            transform: translateX(0);
        }

        .slide-content {
            text-align: center;
            padding: 2rem;
            max-width: 600px;
        }

        .slide-title {
            font-size: 2rem;
            font-weight: 600;
            color: #333;
            margin-bottom: 1.5rem;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }

        .bullet-points {
            list-style: none;
            text-align: left;
            max-width: 500px;
            margin: 0 auto;
        }

        .bullet-points li {
            position: relative;
            padding: 0.75rem 0 0.75rem 2rem;
            font-size: 1.1rem;
            color: #555;
            line-height: 1.6;
        }

        .bullet-points li::before {
            content: '•';
            position: absolute;
            left: 0;
            top: 0.75rem;
            color: #667eea;
            font-size: 1.5rem;
            font-weight: bold;
        }

        .narrator-controls {
          margin-top: 2rem;
          text-align: center;
        }
        
        .narrator-btn {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 25px;
          cursor: pointer;
          font-size: 0.9rem;
          font-weight: 500;
          transition: all 0.3s ease;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .narrator-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(102, 126, 234, 0.3);
        }
        
        .narrator-btn:active {
          transform: translateY(0);
        }

        .navigation {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 1.5rem 2rem;
            background: #f8f9fa;
        }

        .nav-btn {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: 25px;
            cursor: pointer;
            font-size: 1rem;
            font-weight: 500;
            transition: all 0.3s ease;
        }

        .nav-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 25px rgba(102, 126, 234, 0.3);
        }

        .nav-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
            transform: none;
            box-shadow: none;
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
            background: #667eea;
            transform: scale(1.2);
        }

        @media (max-width: 768px) {
            .container {
                width: 95%;
                margin: 1rem;
            }

            .module-title {
                font-size: 1.5rem;
            }

            .slide-title {
                font-size: 1.5rem;
            }

            .bullet-points li {
                font-size: 1rem;
            }

            .navigation {
                padding: 1rem;
            }

            .nav-btn {
                padding: 0.5rem 1rem;
                font-size: 0.9rem;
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
            <button class="nav-btn prev-btn" onclick="previousSlide()">← Previous</button>
            <div class="slide-indicators">
                ${slides.map((_, index) => `<button class="indicator ${index === 0 ? "active" : ""}" onclick="goToSlide(${index})"></button>`).join("")}
            </div>
            <button class="nav-btn next-btn" onclick="nextSlide()">Next →</button>
        </nav>
    </div>

    <script>
        ${narratorScript}
        
        let currentSlideIndex = 0;
        const totalSlides = ${slides.length};

        function updateSlideCounter() {
            document.querySelector('.current-slide').textContent = currentSlideIndex + 1;
        }

        function updateIndicators() {
            document.querySelectorAll('.indicator').forEach((indicator, index) => {
                indicator.classList.toggle('active', index === currentSlideIndex);
            });
        }

        function updateNavButtons() {
            document.querySelector('.prev-btn').disabled = currentSlideIndex === 0;
            document.querySelector('.next-btn').disabled = currentSlideIndex === totalSlides - 1;
        }

        function showSlide(index) {
            document.querySelectorAll('.slide').forEach((slide, i) => {
                slide.classList.toggle('active', i === index);
            });
            currentSlideIndex = index;
            updateSlideCounter();
            updateIndicators();
            updateNavButtons();
            resetSlideAnimation(index);
        }

        function nextSlide() {
            if (currentSlideIndex < totalSlides - 1) {
                showSlide(currentSlideIndex + 1);
            }
        }

        function previousSlide() {
            if (currentSlideIndex > 0) {
                showSlide(currentSlideIndex - 1);
            }
        }

        function goToSlide(index) {
            showSlide(index);
        }

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                nextSlide();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                previousSlide();
            }
        });

        // Initialize
        updateNavButtons();
    </script>
</body>
</html>
  `
}

const generateMinimalCleanHTML = (moduleTitle: string, slides: SlideContent[]): string => {
  // Similar structure with narrator functionality
  return generateModernSlidesHTML(moduleTitle, slides)
    .replace(/background: linear-gradient$$135deg, #667eea 0%, #764ba2 100%$$;/g, "background: #f8f9fa;")
    .replace(/color: white;/g, "color: #333;")
}

const generateCorporateBlueHTML = (moduleTitle: string, slides: SlideContent[]): string => {
  // Similar structure with narrator functionality
  return generateModernSlidesHTML(moduleTitle, slides)
    .replace(/#667eea/g, "#1e40af")
    .replace(/#764ba2/g, "#3b82f6")
}

const generateLMSV1HTML = (moduleTitle: string, slides: SlideContent[]): string => {
  const slidesHTML = slides
    .map(
      (slide, index) => `
    <div class="slide ${index === 0 ? "active" : ""}" data-slide="${index}">
      <div class="slide-content">
        <h2 class="slide-title">${escapeHtml(slide.title)}</h2>
        <ul class="bullet-points">
          ${slide.bulletPoints.map((point, pointIndex) => `<li class="bullet-point" data-point-index="${pointIndex}" style="opacity: 0; transform: translateY(20px); transition: all 0.6s ease; visibility: hidden;">${escapeHtml(point)}</li>`).join("")}
        </ul>
        ${
          slide.narratorNotes && slide.narratorNotes.length > 0
            ? `
          <div class="narrator-controls">
            <button class="narrator-btn" onclick="playNarrator(${index})" data-slide="${index}">
              <span class="play-icon">▶</span>
              <span class="pause-icon" style="display: none;">⏸</span>
              Play Narration
            </button>
          </div>
          <div class="narrator-notes" style="display: none;">
            ${slide.narratorNotes
              .map(
                (note, noteIndex) => `
              <div class="narrator-note" data-note-index="${noteIndex}">
                <span class="note-text">${escapeHtml(note)}</span>
                <audio class="note-audio" preload="none"></audio>
              </div>
            `,
              )
              .join("")}
          </div>
        `
            : ""
        }
      </div>
    </div>
  `,
    )
    .join("")

  const narratorScript = `
    let currentAudios = {};
    let isPlaying = {};
    let currentSlideAudio = null;

    async function generateAudioForSlide(slideIndex) {
      const slide = document.querySelector(\`[data-slide="\${slideIndex}"]\`);
      const narratorNotes = Array.from(slide.querySelectorAll('.narrator-note .note-text')).map(el => el.textContent);
      
      if (narratorNotes.length === 0) return [];

      try {
        const response = await fetch('/api/generate-voice-multiple', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            narratorNotes: narratorNotes,
            slideIndex: slideIndex
          })
        });

        const data = await response.json();
        if (data.success && data.audioFiles) {
          // Store audio URLs in the audio elements
          data.audioFiles.forEach((audioData, index) => {
            if (audioData && audioData.audioUrl) {
              const audioElement = slide.querySelector(\`[data-note-index="\${index}"] .note-audio\`);
              if (audioElement) {
                audioElement.src = audioData.audioUrl;
              }
            }
          });
          return data.audioFiles;
        }
      } catch (error) {
        console.error('Error generating audio:', error);
      }
      return [];
    }

    async function playNarrator(slideIndex) {
      const btn = document.querySelector(\`[data-slide="\${slideIndex}"].narrator-btn\`);
      const playIcon = btn.querySelector('.play-icon');
      const pauseIcon = btn.querySelector('.pause-icon');
      const slide = document.querySelector(\`[data-slide="\${slideIndex}"]\`);

      if (isPlaying[slideIndex]) {
        // Stop current playback
        if (currentSlideAudio) {
          currentSlideAudio.pause();
          currentSlideAudio = null;
        }
        isPlaying[slideIndex] = false;
        playIcon.style.display = 'inline';
        pauseIcon.style.display = 'none';
        btn.innerHTML = '<span class="play-icon">▶</span> Play Narration';
        return;
      }

      const allBulletPoints = slide.querySelectorAll('.bullet-point');
      allBulletPoints.forEach(point => {
        point.style.opacity = '0';
        point.style.transform = 'translateY(20px)';
        point.style.visibility = 'hidden';
      });

      // Generate audio if not already generated
      const audioElements = slide.querySelectorAll('.note-audio');
      const hasAudio = Array.from(audioElements).some(audio => audio.src);
      
      if (!hasAudio) {
        btn.innerHTML = 'Generating Audio...';
        btn.disabled = true;
        await generateAudioForSlide(slideIndex);
        btn.disabled = false;
      }

      // Play audio files sequentially
      const audioFiles = Array.from(slide.querySelectorAll('.note-audio')).filter(audio => audio.src);
      
      if (audioFiles.length === 0) {
        alert('No audio files available for this slide.');
        return;
      }

      isPlaying[slideIndex] = true;
      playIcon.style.display = 'none';
      pauseIcon.style.display = 'inline';
      btn.innerHTML = '<span class="pause-icon">⏸</span> Pause Narration';

      let currentIndex = 0;

      function playNext() {
        if (currentIndex >= audioFiles.length || !isPlaying[slideIndex]) {
          // Finished playing all audio files
          isPlaying[slideIndex] = false;
          playIcon.style.display = 'inline';
          pauseIcon.style.display = 'none';
          btn.innerHTML = '<span class="play-icon">▶</span> Play Narration';
          currentSlideAudio = null;
          return;
        }

        const audio = audioFiles[currentIndex];
        currentSlideAudio = audio;
        
        const bulletPoint = slide.querySelector(\`[data-point-index="\${currentIndex}"]\`);
        if (bulletPoint) {
          bulletPoint.style.visibility = 'visible';
          bulletPoint.style.opacity = '1';
          bulletPoint.style.transform = 'translateY(0)';
          console.log('[v0] Showing bullet point:', currentIndex);
        }
        
        audio.onended = () => {
          console.log('[v0] Audio ended for bullet point:', currentIndex);
          currentIndex++;
          setTimeout(playNext, 150);
        };

        audio.onerror = () => {
          console.error('Error playing audio file:', currentIndex);
          currentIndex++;
          setTimeout(playNext, 100);
        };

        audio.onloadeddata = () => {
          console.log('[v0] Audio loaded for bullet point:', currentIndex);
        };

        audio.ontimeupdate = () => {
          if (bulletPoint && audio.currentTime > 0) {
            bulletPoint.style.visibility = 'visible';
            bulletPoint.style.opacity = '1';
            bulletPoint.style.transform = 'translateY(0)';
          }
        };

        console.log('[v0] Starting audio for bullet point:', currentIndex);
        audio.play().catch(error => {
          console.error('Error playing audio:', error);
          currentIndex++;
          setTimeout(playNext, 100);
        });
      }

      playNext();
    }

    function resetSlideAnimation(slideIndex) {
      const slide = document.querySelector(\`[data-slide="\${slideIndex}"]\`);
      const bulletPoints = slide.querySelectorAll('.bullet-point');
      bulletPoints.forEach(point => {
        point.style.opacity = '0';
        point.style.transform = 'translateY(20px)';
        point.style.visibility = 'hidden';
      });
    }
  `

  return `
<!DOCTYPE html>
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
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 50%, #f59e0b 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 1rem;
        }

        .container {
            background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(20px);
            border-radius: 24px;
            box-shadow: 0 25px 80px rgba(0, 0, 0, 0.15);
            width: 100%;
            max-width: 900px;
            overflow: hidden;
            border: 1px solid rgba(255, 255, 255, 0.2);
        }

        .header {
            background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%);
            color: white;
            padding: 2.5rem 2rem;
            text-align: center;
            position: relative;
        }

        .header::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5"/></pattern></defs><rect width="100" height="100" fill="url(%23grid)"/></svg>');
            opacity: 0.3;
        }

        .module-title {
            font-size: 2.5rem;
            font-weight: 800;
            margin-bottom: 0.5rem;
            position: relative;
            z-index: 1;
        }

        .slide-counter {
            font-size: 1.1rem;
            opacity: 0.9;
            position: relative;
            z-index: 1;
        }

        .slides-container {
            position: relative;
            height: 450px;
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
            transition: all 0.6s cubic-bezier(0.4, 0, 0.2, 1);
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .slide.active {
            opacity: 1;
            transform: translateX(0);
        }

        .slide-content {
            text-align: center;
            padding: 3rem 2rem;
            max-width: 700px;
        }

        .slide-title {
            font-size: 2.2rem;
            font-weight: 700;
            color: #1e293b;
            margin-bottom: 2rem;
            background: linear-gradient(135deg, #0ea5e9, #06b6d4);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            line-height: 1.2;
        }

        .bullet-points {
            list-style: none;
            text-align: left;
            max-width: 600px;
            margin: 0 auto;
            display: grid;
            gap: 1rem;
        }

        .bullet-points li {
            position: relative;
            padding: 1rem 1.5rem 1rem 3rem;
            font-size: 1.1rem;
            color: #475569;
            line-height: 1.7;
            background: rgba(14, 165, 233, 0.05);
            border-radius: 12px;
            border-left: 4px solid transparent;
            background-image: linear-gradient(white, white), linear-gradient(135deg, #0ea5e9, #06b6d4);
            background-origin: border-box;
            background-clip: padding-box, border-box;
            transition: all 0.3s ease;
        }

        .bullet-points li:hover {
            transform: translateX(8px);
            box-shadow: 0 8px 25px rgba(14, 165, 233, 0.15);
        }

        .bullet-points li::before {
            content: '';
            position: absolute;
            left: 1rem;
            top: 50%;
            transform: translateY(-50%);
            width: 8px;
            height: 8px;
            background: linear-gradient(135deg, #0ea5e9, #06b6d4);
            border-radius: 50%;
            box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.2);
        }

        .narrator-controls {
          margin-top: 2rem;
          text-align: center;
        }
        
        .narrator-btn {
          background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%);
          color: white;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 25px;
          cursor: pointer;
          font-size: 0.9rem;
          font-weight: 500;
          transition: all 0.3s ease;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .narrator-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(14, 165, 233, 0.3);
        }
        
        .narrator-btn:active {
          transform: translateY(0);
        }

        .navigation {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 2rem;
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
        }

        .nav-btn {
            background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%);
            color: white;
            border: none;
            padding: 1rem 2rem;
            border-radius: 50px;
            cursor: pointer;
            font-size: 1rem;
            font-weight: 600;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(14, 165, 233, 0.2);
        }

        .nav-btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 30px rgba(14, 165, 233, 0.3);
        }

        .nav-btn:active {
            transform: translateY(-1px);
        }

        .nav-btn:disabled {
            opacity: 0.4;
            cursor: not-allowed;
            transform: none;
            box-shadow: 0 4px 15px rgba(14, 165, 233, 0.1);
        }

        .slide-indicators {
            display: flex;
            gap: 0.75rem;
        }

        .indicator {
            width: 14px;
            height: 14px;
            border-radius: 50%;
            border: none;
            background: rgba(14, 165, 233, 0.2);
            cursor: pointer;
            transition: all 0.3s ease;
            position: relative;
        }

        .indicator.active {
            background: linear-gradient(135deg, #0ea5e9, #06b6d4);
            transform: scale(1.3);
            box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.2);
        }

        @media (max-width: 768px) {
            .container {
                margin: 0.5rem;
            }

            .module-title {
                font-size: 2rem;
            }

            .slide-title {
                font-size: 1.8rem;
            }

            .bullet-points li {
                font-size: 1rem;
                padding: 0.75rem 1rem 0.75rem 2.5rem;
            }

            .navigation {
                padding: 1.5rem;
                flex-direction: column;
                gap: 1rem;
            }

            .nav-btn {
                padding: 0.75rem 1.5rem;
                font-size: 0.9rem;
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
            <button class="nav-btn prev-btn" onclick="previousSlide()">← Previous</button>
            <div class="slide-indicators">
                ${slides.map((_, index) => `<button class="indicator ${index === 0 ? "active" : ""}" onclick="goToSlide(${index})"></button>`).join("")}
            </div>
            <button class="nav-btn next-btn" onclick="nextSlide()">Next →</button>
        </nav>
    </div>

    <script>
        ${narratorScript}
        
        let currentSlideIndex = 0;
        const totalSlides = ${slides.length};

        function updateSlideCounter() {
            document.querySelector('.current-slide').textContent = currentSlideIndex + 1;
        }

        function updateIndicators() {
            document.querySelectorAll('.indicator').forEach((indicator, index) => {
                indicator.classList.toggle('active', index === currentSlideIndex);
            });
        }

        function updateNavButtons() {
            document.querySelector('.prev-btn').disabled = currentSlideIndex === 0;
            document.querySelector('.next-btn').disabled = currentSlideIndex === totalSlides - 1;
        }

        function showSlide(index) {
            document.querySelectorAll('.slide').forEach((slide, i) => {
                slide.classList.toggle('active', i === index);
            });
            currentSlideIndex = index;
            updateSlideCounter();
            updateIndicators();
            updateNavButtons();
            resetSlideAnimation(index);
        }

        function nextSlide() {
            if (currentSlideIndex < totalSlides - 1) {
                showSlide(currentSlideIndex + 1);
            }
        }

        function previousSlide() {
            if (currentSlideIndex > 0) {
                showSlide(currentSlideIndex - 1);
            }
        }

        function goToSlide(index) {
            showSlide(index);
        }

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                nextSlide();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                previousSlide();
            }
        });

        // Initialize
        updateNavButtons();
    </script>
</body>
</html>
  `
}

export function generateHTML(moduleTitle: string, slides: SlideContent[], templateId: string): string {
  switch (templateId) {
    case "modern-slides":
      return generateModernSlidesHTML(moduleTitle, slides)
    case "minimal-clean":
      return generateMinimalCleanHTML(moduleTitle, slides)
    case "corporate-blue":
      return generateCorporateBlueHTML(moduleTitle, slides)
    case "lms-v1":
      return generateLMSV1HTML(moduleTitle, slides)
    default:
      return generateModernSlidesHTML(moduleTitle, slides)
  }
}

export class HTMLGenerator {
  static generate(moduleTitle: string, slides: SlideContent[], templateId: string): string {
    return generateHTML(moduleTitle, slides, templateId)
  }
}
