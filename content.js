(() => {
  'use strict';

  const MIN_RATE = 0.10;
  const MAX_RATE = 8.00;
  const DEFAULT_RATE = 1.00;

  const state = {
    rate: DEFAULT_RATE,
    lastCustomRate: 2.00,
    rememberSpeed: true,
    preservesPitch: true,
    showHud: true
  };

  let hudTimer = null;
  let scanTimer = null;
  let trackedVideo = null;
  let observedPlayer = null;
  let playerClassObserver = null;
  let wasAdPlaying = false;

  function clampRate(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return DEFAULT_RATE;
    const clamped = Math.min(MAX_RATE, Math.max(MIN_RATE, num));
    return Math.round(clamped * 100) / 100;
  }

  function isAdPlaying() {
    const player = document.querySelector('#movie_player');
    return !!(
      player &&
      (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))
    );
  }

  function getActiveVideo() {
    // 1. Active YouTube Shorts renderer
    const activeShort = document.querySelector('ytd-reel-video-renderer[is-active] video');
    if (activeShort) return activeShort;

    // 2. Standard watch/embed main player
    const main = document.querySelector('video.html5-main-video');
    if (main && main.isConnected) return main;

    // 3. Fallback to largest visible video element
    const videos = Array.from(document.querySelectorAll('video'));
    if (videos.length === 0) return null;

    let best = null;
    let bestArea = -1;
    for (const v of videos) {
      const r = v.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea) {
        bestArea = area;
        best = v;
      }
    }
    return best || videos[0];
  }

  function ensureHudElement() {
    let hud = document.getElementById('tubedeck-hud');
    const host = document.querySelector('#movie_player') || document.body;
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'tubedeck-hud';
      hud.innerHTML =
        '<span class="tubedeck-hud-tag">DECK</span>' +
        '<span class="tubedeck-hud-rate">1.00x</span>' +
        '<span class="tubedeck-hud-bar"><span class="tubedeck-hud-fill"></span></span>';
    }
    if (hud.parentElement !== host && host) {
      host.appendChild(hud);
    }
    return hud;
  }

  function showHud(rate) {
    if (!state.showHud) return;
    const hud = ensureHudElement();
    const rateEl = hud.querySelector('.tubedeck-hud-rate');
    const fillEl = hud.querySelector('.tubedeck-hud-fill');
    if (rateEl) rateEl.textContent = `${rate.toFixed(2)}x`;
    if (fillEl) {
      const pct = ((rate - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100;
      fillEl.style.width = `${Math.max(2, Math.min(100, pct))}%`;
    }
    hud.classList.add('tubedeck-hud--visible');
    if (hudTimer) clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      hud.classList.remove('tubedeck-hud--visible');
    }, 1100);
  }

  function applyRateToVideo(video, rate, showNotification = false) {
    if (!video || !video.isConnected) return;
    if (isAdPlaying()) return;

    const target = clampRate(rate);
    if (typeof video.preservesPitch === 'boolean' && video.preservesPitch !== state.preservesPitch) {
      video.preservesPitch = state.preservesPitch;
    }
    if (Math.abs(video.playbackRate - target) > 0.001) {
      video.playbackRate = target;
    }

    if (showNotification) {
      showHud(target);
    }
  }

  function setRate(newRate, { persist = true, showNotification = true } = {}) {
    const clamped = clampRate(newRate);
    if (Math.abs(clamped - 1.0) > 0.001) {
      state.lastCustomRate = clamped;
    }
    state.rate = clamped;

    const video = getActiveVideo();
    if (video) {
      attachVideoListeners(video);
      applyRateToVideo(video, clamped, showNotification);
    } else if (showNotification) {
      showHud(clamped);
    }

    if (persist && state.rememberSpeed) {
      chrome.storage.local.set({
        rate: state.rate,
        lastCustomRate: state.lastCustomRate
      });
    }
  }

  function onVideoRateChange() {
    if (isAdPlaying()) return;
    const video = getActiveVideo();
    if (!video) return;
    // Idempotent enforcement: only write playbackRate if it actually drifted from state.rate
    if (Math.abs(video.playbackRate - state.rate) > 0.001) {
      applyRateToVideo(video, state.rate, false);
    }
  }

  function onVideoReady() {
    const video = getActiveVideo();
    if (!video) return;
    attachVideoListeners(video);
    const target = state.rememberSpeed ? state.rate : DEFAULT_RATE;
    if (!state.rememberSpeed) state.rate = DEFAULT_RATE;
    applyRateToVideo(video, target, false);
  }

  function attachVideoListeners(video) {
    if (!video || video === trackedVideo) return;
    if (trackedVideo) {
      trackedVideo.removeEventListener('ratechange', onVideoRateChange);
      trackedVideo.removeEventListener('loadedmetadata', onVideoReady);
      trackedVideo.removeEventListener('playing', onVideoReady);
    }
    trackedVideo = video;
    video.addEventListener('ratechange', onVideoRateChange);
    video.addEventListener('loadedmetadata', onVideoReady);
    video.addEventListener('playing', onVideoReady);
  }

  function observePlayerAdTransitions() {
    const player = document.querySelector('#movie_player');
    if (!player || player === observedPlayer) return;

    if (playerClassObserver) {
      playerClassObserver.disconnect();
    }
    observedPlayer = player;
    wasAdPlaying = isAdPlaying();

    playerClassObserver = new MutationObserver(() => {
      const nowAd = isAdPlaying();
      if (wasAdPlaying && !nowAd) {
        // Ad just ended: immediately restore target rate on the content video
        const video = getActiveVideo();
        if (video) {
          attachVideoListeners(video);
          applyRateToVideo(video, state.rate, false);
        }
      }
      wasAdPlaying = nowAd;
    });
    playerClassObserver.observe(player, { attributes: true, attributeFilter: ['class'] });
  }

  function isEditableTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return !!target.closest('[contenteditable="true"]');
  }

  function handleKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target)) return;

    const step = e.shiftKey ? 0.05 : 0.25;
    if (e.code === 'BracketRight') {
      e.preventDefault();
      setRate(state.rate + step);
    } else if (e.code === 'BracketLeft') {
      e.preventDefault();
      setRate(state.rate - step);
    } else if (e.code === 'Backslash') {
      e.preventDefault();
      if (Math.abs(state.rate - 1.0) < 0.01) {
        setRate(state.lastCustomRate || 2.0);
      } else {
        setRate(1.0);
      }
    }
  }

  function scheduleVideoScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      observePlayerAdTransitions();
      const video = getActiveVideo();
      if (video && video !== trackedVideo) {
        attachVideoListeners(video);
        onVideoReady();
      }
    }, 100);
  }

  function initObserver() {
    const observer = new MutationObserver(scheduleVideoScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    observePlayerAdTransitions();
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return false;

    if (msg.type === 'GET_STATE') {
      const video = getActiveVideo();
      sendResponse({
        ok: true,
        rate: state.rate,
        actualRate: video ? video.playbackRate : state.rate,
        hasVideo: !!video,
        rememberSpeed: state.rememberSpeed,
        preservesPitch: state.preservesPitch,
        showHud: state.showHud
      });
      return true;
    }

    if (msg.type === 'SET_RATE') {
      setRate(msg.rate, { persist: true, showNotification: true });
      sendResponse({ ok: true, rate: state.rate });
      return true;
    }

    if (msg.type === 'RESET_RATE') {
      setRate(DEFAULT_RATE, { persist: true, showNotification: true });
      sendResponse({ ok: true, rate: state.rate });
      return true;
    }

    if (msg.type === 'SET_SETTINGS') {
      if (typeof msg.rememberSpeed === 'boolean') state.rememberSpeed = msg.rememberSpeed;
      if (typeof msg.preservesPitch === 'boolean') state.preservesPitch = msg.preservesPitch;
      if (typeof msg.showHud === 'boolean') state.showHud = msg.showHud;

      chrome.storage.local.set({
        rememberSpeed: state.rememberSpeed,
        preservesPitch: state.preservesPitch,
        showHud: state.showHud
      });

      const video = getActiveVideo();
      if (video) applyRateToVideo(video, state.rate, false);
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });

  chrome.storage.local.get(
    {
      rate: DEFAULT_RATE,
      lastCustomRate: 2.00,
      rememberSpeed: true,
      preservesPitch: true,
      showHud: true
    },
    (saved) => {
      state.rememberSpeed = Boolean(saved.rememberSpeed);
      state.preservesPitch = Boolean(saved.preservesPitch);
      state.showHud = Boolean(saved.showHud);
      state.lastCustomRate = clampRate(saved.lastCustomRate);
      state.rate = state.rememberSpeed ? clampRate(saved.rate) : DEFAULT_RATE;

      observePlayerAdTransitions();
      const video = getActiveVideo();
      if (video) {
        attachVideoListeners(video);
        applyRateToVideo(video, state.rate, false);
      }
    }
  );

  window.addEventListener('yt-navigate-finish', onVideoReady, true);
  window.addEventListener('yt-page-data-updated', onVideoReady, true);
  window.addEventListener('keydown', handleKeyDown, true);
  initObserver();
})();
