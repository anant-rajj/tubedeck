(() => {
  'use strict';

  const MIN_RATE = 0.10;
  const MAX_RATE = 8.00;

  const rateDisplay = document.getElementById('rate-display');
  const rateSlider = document.getElementById('rate-slider');
  const statusBadge = document.getElementById('status-badge');
  const resetBtn = document.getElementById('reset-btn');
  const optRemember = document.getElementById('opt-remember');
  const optPitch = document.getElementById('opt-pitch');
  const optHud = document.getElementById('opt-hud');
  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
  const stepBtns = Array.from(document.querySelectorAll('.step-row .btn[data-delta]'));

  let currentRate = 1.00;
  let activeTabId = null;

  function clampRate(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 1.00;
    return Math.round(Math.min(MAX_RATE, Math.max(MIN_RATE, num)) * 100) / 100;
  }

  function renderRate(rate) {
    currentRate = clampRate(rate);
    rateDisplay.textContent = `${currentRate.toFixed(2)}x`;
    rateSlider.value = currentRate.toFixed(2);
    for (const btn of presetBtns) {
      const btnRate = Number(btn.dataset.rate);
      btn.classList.toggle('is-active', Math.abs(btnRate - currentRate) < 0.01);
    }
  }

  function setStatus(label, kind) {
    statusBadge.textContent = label;
    statusBadge.className = `badge badge--${kind}`;
  }

  function sendToTab(payload) {
    return new Promise((resolve) => {
      if (!activeTabId) {
        resolve(null);
        return;
      }
      chrome.tabs.sendMessage(activeTabId, payload, (res) => {
        if (chrome.runtime.lastError) {
          resolve(null);
        } else {
          resolve(res);
        }
      });
    });
  }

  async function updateRate(newRate) {
    const clamped = clampRate(newRate);
    renderRate(clamped);
    await chrome.storage.local.set({ rate: clamped });
    await sendToTab({ type: 'SET_RATE', rate: clamped });
  }

  async function updateSettings() {
    const payload = {
      type: 'SET_SETTINGS',
      rememberSpeed: optRemember.checked,
      preservesPitch: optPitch.checked,
      showHud: optHud.checked
    };
    await chrome.storage.local.set({
      rememberSpeed: payload.rememberSpeed,
      preservesPitch: payload.preservesPitch,
      showHud: payload.showHud
    });
    await sendToTab(payload);
  }

  rateSlider.addEventListener('input', () => {
    updateRate(rateSlider.value);
  });

  resetBtn.addEventListener('click', () => {
    updateRate(1.00);
  });

  for (const btn of stepBtns) {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.delta);
      updateRate(currentRate + delta);
    });
  }

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      updateRate(Number(btn.dataset.rate));
    });
  }

  optRemember.addEventListener('change', updateSettings);
  optPitch.addEventListener('change', updateSettings);
  optHud.addEventListener('change', updateSettings);

  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    const tab = tabs[0];
    const url = tab && tab.url ? tab.url : '';
    const isYouTube = /^https:\/\/(www\.|m\.)?youtube(-nocookie)?\.com\//.test(url);

    if (tab && isYouTube) {
      activeTabId = tab.id;
      const state = await sendToTab({ type: 'GET_STATE' });
      if (state && state.ok) {
        setStatus(state.hasVideo ? '[CONNECTED]' : '[YT_READY]', 'ok');
        renderRate(state.rate);
        optRemember.checked = state.rememberSpeed;
        optPitch.checked = state.preservesPitch;
        optHud.checked = state.showHud;
        return;
      }
      setStatus('[RELOAD_YT]', 'warn');
    } else {
      setStatus('[NO_YT_TAB]', 'dim');
    }

    chrome.storage.local.get(
      { rate: 1.00, rememberSpeed: true, preservesPitch: true, showHud: true },
      (saved) => {
        renderRate(saved.rate);
        optRemember.checked = Boolean(saved.rememberSpeed);
        optPitch.checked = Boolean(saved.preservesPitch);
        optHud.checked = Boolean(saved.showHud);
      }
    );
  });
})();
