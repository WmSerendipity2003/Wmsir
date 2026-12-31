(function () {
  'use strict';

  if (window.WmsirFlowersHome) return;

  const script = document.currentScript;
  const banner = document.getElementById('banner');
  if (!script || !banner) return;

  const assetRoot = new URL('./', script.src);
  const storageKey = 'wmsir.flowers.soundMuted';
  const experience = document.createElement('div');
  experience.className = 'flowers-experience';
  experience.setAttribute('data-flowers-state', 'cover');
  experience.innerHTML = `
    <div class="flowers-frame">
      <video class="flowers-video" playsinline webkit-playsinline x5-playsinline preload="metadata" muted aria-hidden="true"></video>
      <button class="flowers-trigger" type="button" aria-label="播放花束动画和音乐"></button>
    </div>
    <button class="flowers-hint" type="button">轻触，让回忆再次盛开。</button>
    <button class="flowers-sound" type="button" aria-label="静音" aria-pressed="false" title="静音">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.15" aria-hidden="true">
        <circle cx="12" cy="12" r="8.7"/>
        <circle cx="12" cy="12" r="6.35" opacity=".45"/>
        <circle cx="12" cy="12" r="2.15" fill="currentColor" stroke="none"/>
        <circle cx="12" cy="8.25" r=".62" fill="currentColor" stroke="none"/>
      </svg>
    </button>`;

  banner.classList.add('flowers-banner');
  banner.removeAttribute('parallax');
  banner.appendChild(experience);

  const video = experience.querySelector('.flowers-video');
  const frame = experience.querySelector('.flowers-frame');
  const trigger = experience.querySelector('.flowers-trigger');
  const hint = experience.querySelector('.flowers-hint');
  const sound = experience.querySelector('.flowers-sound');

  video.poster = new URL('flowers-poster.webp', assetRoot).href;
  video.src = new URL('flowers.mp4', assetRoot).href;
  video.loop = false;
  video.controls = false;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('x5-playsinline', '');

  let savedMuted = false;
  try {
    savedMuted = localStorage.getItem(storageKey) === 'true';
  } catch (error) {
    savedMuted = false;
  }
  video.muted = savedMuted;

  let starting = false;
  let leaving = false;

  // 将 video 硬件叠加层对齐到物理像素边界，避免桌面端缩放时的 1px 黑色接缝。
  function fitFrameToPhysicalPixels() {
    const stageWidth = banner.clientWidth;
    const stageHeight = banner.clientHeight;
    if (!stageWidth || !stageHeight) return;
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.min(stageWidth / 1080, stageHeight / 1920);
    const width = Math.max(1, Math.floor(1080 * scale * dpr)) / dpr;
    const height = Math.max(1, Math.floor(1920 * scale * dpr)) / dpr;
    const left = Math.floor(((stageWidth - width) / 2) * dpr) / dpr;
    const top = Math.floor(((stageHeight - height) / 2) * dpr) / dpr;
    frame.style.position = 'absolute';
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.left = `${left}px`;
    frame.style.top = `${top}px`;
  }

  function isPlaying() {
    return !video.paused && !video.ended;
  }

  function saveSoundPreference() {
    try {
      localStorage.setItem(storageKey, String(video.muted));
    } catch (error) {
      // Privacy mode can reject storage; the in-page preference still works.
    }
  }

  function pauseOtherMedia() {
    document.querySelectorAll('audio, video').forEach(media => {
      if (media !== video) {
        try {
          media.pause();
        } catch (error) {
          // Ignore media elements without a usable source.
        }
      }
    });
  }

  function updateUI() {
    const playing = isPlaying();
    const musicPlaying = playing && !video.muted;
    experience.classList.toggle('is-busy', starting);
    experience.classList.toggle('is-playing', playing);
    experience.classList.toggle('is-finished', video.ended);
    experience.setAttribute('data-flowers-state', video.ended ? 'finished' : playing ? 'playing' : starting ? 'starting' : 'cover');
    hint.disabled = starting || playing;
    sound.classList.toggle('is-audio-active', musicPlaying);
    sound.classList.toggle('is-muted', video.muted);
    sound.setAttribute('aria-pressed', String(video.muted));
    sound.setAttribute('aria-label', video.muted ? '取消静音' : '静音');
    sound.title = video.muted ? '取消静音' : '静音';
    const soundLabel = video.muted ? '花束动画' : '花束动画和音乐';
    trigger.setAttribute('aria-label', video.ended ? `重新播放${soundLabel}` : playing ? `正在播放${soundLabel}` : `播放${soundLabel}`);
  }

  function settleOnFinalFrame() {
    if (video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0) {
      try {
        video.currentTime = video.duration;
      } catch (error) {
        // The poster remains visible when a browser cannot seek yet.
      }
    }
  }

  function pauseForInterruption() {
    starting = false;
    leaving = true;
    if (!video.paused) video.pause();
    settleOnFinalFrame();
    experience.classList.remove('is-busy', 'is-playing');
    updateUI();
    leaving = false;
  }

  async function startPlayback(event) {
    if (event) event.preventDefault();
    if (starting || isPlaying()) return;

    starting = true;
    experience.classList.remove('is-finished');
    pauseOtherMedia();
    video.loop = false;
    video.muted = savedMuted;
    updateUI();

    try {
      video.currentTime = 0;
      await video.play();
    } catch (error) {
      starting = false;
      experience.classList.remove('is-busy', 'is-playing');
      experience.setAttribute('data-flowers-state', 'cover');
      settleOnFinalFrame();
      updateUI();
      console.warn('[flowers-home] playback did not start:', error && error.name ? error.name : error);
    } finally {
      if (!starting) return;
      starting = false;
      updateUI();
    }
  }

  trigger.addEventListener('click', startPlayback);
  hint.addEventListener('click', startPlayback);
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    savedMuted = video.muted;
    saveSoundPreference();
    updateUI();
  });

  video.addEventListener('play', () => {
    pauseOtherMedia();
    updateUI();
  });
  video.addEventListener('playing', () => {
    starting = false;
    updateUI();
  });
  video.addEventListener('pause', () => {
    if (!leaving) starting = false;
    updateUI();
  });
  video.addEventListener('ended', () => {
    starting = false;
    updateUI();
  });
  video.addEventListener('volumechange', updateUI);
  video.addEventListener('error', () => {
    starting = false;
    leaveCoverState();
  });
  video.addEventListener('loadedmetadata', updateUI);

  function leaveCoverState() {
    experience.classList.remove('is-busy', 'is-playing', 'is-finished');
    experience.setAttribute('data-flowers-state', 'cover');
    updateUI();
  }

  function onOtherMediaPlay(event) {
    if (event.target === video) {
      pauseOtherMedia();
    } else if (isPlaying()) {
      try {
        event.target.pause();
      } catch (error) {
        // Ignore media elements that cannot be paused.
      }
    }
  }

  function onPageHide() {
    pauseForInterruption();
  }

  function onPageShow(event) {
    if (!event.persisted) return;
    pauseForInterruption();
  }

  function onVisibilityChange() {
    if (document.hidden) pauseForInterruption();
  }

  document.addEventListener('play', onOtherMediaPlay, true);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', fitFrameToPhysicalPixels);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitFrameToPhysicalPixels);
  }
  const frameResizeObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(fitFrameToPhysicalPixels)
    : null;
  if (frameResizeObserver) frameResizeObserver.observe(banner);

  // Entering the homepage never lets a previously configured player continue.
  pauseOtherMedia();
  fitFrameToPhysicalPixels();
  updateUI();

  window.WmsirFlowersHome = {
    play: startPlayback,
    pause: pauseForInterruption,
    destroy() {
      video.pause();
      trigger.removeEventListener('click', startPlayback);
      hint.removeEventListener('click', startPlayback);
      document.removeEventListener('play', onOtherMediaPlay, true);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', fitFrameToPhysicalPixels);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', fitFrameToPhysicalPixels);
      }
      if (frameResizeObserver) frameResizeObserver.disconnect();
      experience.remove();
      banner.classList.remove('flowers-banner');
      delete window.WmsirFlowersHome;
    }
  };
})();
