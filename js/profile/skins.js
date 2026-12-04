import { API_BASE, apiRequest, showToast } from './api.js';
import { extractSkinHeadDataUrl } from './state.js';
import { ensureActiveSlider, ensureGlideHoverSlider, observeSlider, positionSlider } from '../sliders.js';

export function initSkins(ctx) {
  const skinInput = document.getElementById('skinInput');
  const skinFileInput = document.getElementById('skinFileInput');
  const skinConfirmPanel = document.getElementById('skinConfirmPanel');
  const skinConfirmDesc = document.getElementById('skinConfirmDesc');
  const confirmSkinBtn = document.getElementById('confirmSkinBtn');
  const cancelSkinBtn = document.getElementById('cancelSkinBtn');
  const skinForm = document.getElementById('skinForm');
  const skinModelSwitch = document.getElementById('skinModelSwitch');
  const skinModelSlider = ensureActiveSlider(skinModelSwitch);
  if (skinModelSwitch) {
    ensureGlideHoverSlider(skinModelSwitch, '.deck-switch-btn', false);
  }
  const skinModelBtns = document.querySelectorAll('[data-skin-model]');

  const syncSlider = (animate = false) => positionSlider(skinModelSwitch, skinModelSlider, '.deck-switch-btn.is-active', animate);
  observeSlider(skinModelSwitch, syncSlider);
  syncSlider(false);

  let pendingSkinPayload = null;
  let livePreviewSkin = '';
  let previewDebounceTimer = null;
  let draftSkinModel = null;

  const getDraftSkinModel = () => (
    draftSkinModel || (ctx.getState().skinModel === 'slim' ? 'slim' : 'classic')
  );

  function updateSkinModelUI(animate = false) {
    const model = getDraftSkinModel();
    skinModelBtns.forEach((btn) => {
      const active = btn.dataset.skinModel === model;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    syncSlider(animate);
  }

  ctx.updateSkinModelUI = () => updateSkinModelUI(false);

  skinModelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const model = btn.dataset.skinModel === 'slim' ? 'slim' : 'classic';
      draftSkinModel = model;
      updateSkinModelUI(true);
      if (pendingSkinPayload) {
        pendingSkinPayload.skinModel = model;
        if (skinConfirmDesc) {
          const mLabel = model === 'slim' ? 'Slim (Alex)' : 'Classic (Steve)';
          skinConfirmDesc.textContent = `Скин: ${pendingSkinPayload.skin} • Модель: ${mLabel}`;
        }
      }
      window.__fuzoraRenderSkin3d?.();
    });
  });

  function isValidSkinUrl(val) {
    if (!val || val.length > 256) return false;
    if (!/^[\x21-\x7E]+$/.test(val) || /["'`;\\<>|]/.test(val)) return false;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function isValidPreviewSkinInput(val) {
    const isValidNick = /^[A-Za-z0-9_]{3,16}$/.test(val);
    return isValidNick || isValidSkinUrl(val);
  }

  function updateLiveSkinPreview(rawVal) {
    const val = String(rawVal || '').trim();
    if (pendingSkinPayload && pendingSkinPayload.skin !== val) {
      pendingSkinPayload = null;
      window.__fuzoraPendingSkin = null;
      if (skinConfirmPanel) skinConfirmPanel.hidden = true;
    }
    if (!val) {
      livePreviewSkin = '';
      window.__fuzoraRenderSkin3d?.();
      return;
    }
    if (!isValidPreviewSkinInput(val)) return;
    livePreviewSkin = val;
    window.__fuzoraRenderSkin3d?.();
  }

  if (skinInput) {
    skinInput.addEventListener('input', () => {
      const cleaned = skinInput.value.replace(/[^\x21-\x7E]|["'`;\\<>|]/g, '');
      if (cleaned !== skinInput.value) {
        const pos = skinInput.selectionStart;
        const diff = skinInput.value.length - cleaned.length;
        skinInput.value = cleaned;
        if (typeof pos === 'number') {
          const nextPos = Math.max(0, pos - diff);
          skinInput.setSelectionRange(nextPos, nextPos);
        }
      }
      clearTimeout(previewDebounceTimer);
      previewDebounceTimer = setTimeout(() => {
        updateLiveSkinPreview(skinInput.value);
      }, 250);
    });
    skinInput.addEventListener('change', () => {
      clearTimeout(previewDebounceTimer);
      updateLiveSkinPreview(skinInput.value);
    });
    skinInput.addEventListener('blur', () => {
      clearTimeout(previewDebounceTimer);
      updateLiveSkinPreview(skinInput.value);
    });
  }

  function getSkinCooldownRemaining() {
    return 0;
  }

  function updateSkinCooldownUI() {
    const elNode = document.getElementById('skinCooldownNote');
    if (elNode) {
      elNode.textContent = '';
      elNode.hidden = true;
    }
  }

  function openSkinConfirm(payload) {
    pendingSkinPayload = { ...payload, skinModel: getDraftSkinModel() };
    window.__fuzoraPendingSkin = pendingSkinPayload;
    if (skinConfirmDesc) {
      const mLabel = pendingSkinPayload.skinModel === 'slim' ? 'Slim (Alex)' : 'Classic (Steve)';
      skinConfirmDesc.textContent = `Скин: ${pendingSkinPayload.skin} • Модель: ${mLabel}`;
    }
    if (skinConfirmPanel) {
      skinConfirmPanel.hidden = false;
      skinConfirmPanel.classList.remove('is-content-entering');
      void skinConfirmPanel.offsetWidth;
      skinConfirmPanel.classList.add('is-content-entering');
    }
    updateSkinCooldownUI();
    window.__fuzoraRenderSkin3d?.();
  }

  cancelSkinBtn?.addEventListener('click', () => {
    pendingSkinPayload = null;
    window.__fuzoraPendingSkin = null;
    draftSkinModel = null;
    if (skinConfirmPanel) skinConfirmPanel.hidden = true;
    ctx.updateSkinModelUI?.();
    window.__fuzoraRenderSkin3d?.();
  });

  confirmSkinBtn?.addEventListener('click', async () => {
    if (!pendingSkinPayload) return;
    const state = ctx.getState();
    const payload = pendingSkinPayload;
    pendingSkinPayload = null;
    window.__fuzoraPendingSkin = null;
    draftSkinModel = null;
    if (skinConfirmPanel) skinConfirmPanel.hidden = true;
    state.skinName = payload.skin;
    state.skinModel = payload.skinModel;
    state.skinDataUrl = payload.skinDataUrl || '';
    state.skinHeadUrl = payload.skinHeadUrl || '';
    state.skinUrl = '';
    state.skinUpdatedAt = Date.now();
    ctx.saveDemo();
    ctx.render();
    updateSkinCooldownUI();
    if (state.demo) {
      showToast('Скин применён (предпросмотр)');
      return;
    }
    try {
      const updated = await apiRequest('/api/profile/skin', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      if (updated && typeof updated === 'object') {
        Object.assign(state, updated);
        ctx.render();
        updateSkinCooldownUI();
      }
      window.dispatchEvent(new CustomEvent('fuzora:skin-updated', { detail: updated || state }));
      if (updated?.savedOffline) {
        showToast('Скин сохранён! Он автоматически применится при входе на сервер.');
      } else if (updated?.rconWarning) {
        showToast(updated.rconWarning);
      } else {
        showToast('Скин сохранён и отправлен на сервер!');
      }
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  if (skinFileInput) {
    skinFileInput.addEventListener('change', async () => {
      const file = skinFileInput.files && skinFileInput.files[0];
      skinFileInput.value = '';
      if (!file) return;
      try {
        const { skinDataUrl, headDataUrl } = await extractSkinHeadDataUrl(file);
        // Use a valid nickname format for the skin field so the backend
        // doesn't try to validate it as a Mojang nick or URL.
        const skinFallback = file.name.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'custom';
        openSkinConfirm({ skin: skinFallback, fileName: file.name, skinDataUrl, skinHeadUrl: headDataUrl });
      } catch (err) {
        showToast(`Ошибка: ${err.message}`);
      }
    });
  }

  if (skinForm) {
    skinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const skin = skinInput ? skinInput.value.trim() : '';
      if (!skin) return;
      if (!isValidPreviewSkinInput(skin)) {
        showToast('Разрешены только английские символы: ник лицензии (3–16 символов) или ссылка https://...');
        return;
      }
      openSkinConfirm({ skin });
    });
  }

  function renderSkin3d() {
    const state = ctx.getState();
    const skinCanvas = document.getElementById('skin3dCanvas');
    const bannerSkinCanvas = document.getElementById('profileBannerSkinCanvas');
    const canvases = [skinCanvas, bannerSkinCanvas].filter(Boolean);
    if (!canvases.length) return;

    const skinTarget = state.skinName || state.nickname || 'Steve';
    const v = state.skinUpdatedAt ? `?v=${state.skinUpdatedAt}` : '';
    const apiOrigin = (API_BASE || '').replace(/\/+$/, '');
    const withVersion = (url) => {
      if (!url || !state.skinUpdatedAt || url.startsWith('data:') || /[?&]v=/.test(url)) return url;
      return `${url}${url.includes('?') ? '&' : '?'}v=${state.skinUpdatedAt}`;
    };
    const toApiSkinUrl = (target, appendVersion = false) => {
      const val = String(target || '').trim();
      if (!val) return `${apiOrigin}/api/skins/Steve.png`;
      if (val.startsWith('data:image/png')) return val;
      if (/^https?:\/\//i.test(val)) {
        const skinMatch = val.match(/^https?:\/\/[^/]+\/api\/skins\/(.+)$/i);
        if (skinMatch) {
          const rewritten = `${apiOrigin}/api/skins/${skinMatch[1]}`;
          return appendVersion ? withVersion(rewritten) : rewritten;
        }
        return `${apiOrigin}/api/skins/proxy?url=${encodeURIComponent(val)}`;
      }
      const cleanNick = val.replace(/\.png$/i, '');
      return `${apiOrigin}/api/skins/${encodeURIComponent(cleanNick)}.png${appendVersion ? v : ''}`;
    };
    const getSkinTex = (isDraft) => {
      if (isDraft && window.__fuzoraPendingSkin) {
        const p = window.__fuzoraPendingSkin;
        if (p.skinDataUrl && p.skinDataUrl.startsWith('data:image/png')) return p.skinDataUrl;
        if (p.skin) return toApiSkinUrl(p.skin, false);
      }
      if (isDraft) {
        const inputVal = skinInput ? skinInput.value.trim() : '';
        if (inputVal && isValidPreviewSkinInput(inputVal)) {
          livePreviewSkin = inputVal;
        }
        if (livePreviewSkin) {
          return toApiSkinUrl(livePreviewSkin, false);
        }
      }
      if (state.skinDataUrl && state.skinDataUrl.startsWith('data:image/png')) {
        return state.skinDataUrl;
      }
      if (state.skinUrl) {
        return toApiSkinUrl(state.skinUrl, true);
      }
      return toApiSkinUrl(skinTarget, true);
    };

    const safeLoadSkin = (viewer, source, svModel) => {
      try {
        const res = viewer.loadSkin(source, { model: svModel });
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch (err) {
        console.warn('[profile:skinview3d:loadSkin]', err);
      }
    };

    const loadCorsTexture = (canvas, viewer, tex, svModel) => {
      if (!viewer) return;
      window.__fuzoraSkinLoadSeqMap = window.__fuzoraSkinLoadSeqMap || new Map();
      const seq = (window.__fuzoraSkinLoadSeqMap.get(canvas) || 0) + 1;
      window.__fuzoraSkinLoadSeqMap.set(canvas, seq);

      if (tex.startsWith('data:')) {
        safeLoadSkin(viewer, tex, svModel);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (window.__fuzoraSkinLoadSeqMap.get(canvas) !== seq) return;
        safeLoadSkin(viewer, img, svModel);
      };
      img.onerror = () => {
        if (window.__fuzoraSkinLoadSeqMap.get(canvas) !== seq) return;
        const fallbackUrl = `${apiOrigin}/api/skins/Steve.png`;
        if (tex !== fallbackUrl) {
          const fb = new Image();
          fb.crossOrigin = 'anonymous';
          fb.onload = () => {
            if (window.__fuzoraSkinLoadSeqMap.get(canvas) !== seq) return;
            safeLoadSkin(viewer, fb, svModel);
          };
          fb.src = fallbackUrl;
        }
      };
      img.src = tex;
    };

    const applyToViewer = (sv3d) => {
      if (!sv3d) return;
      window.__fuzoraSkinViewers = window.__fuzoraSkinViewers || new Map();
      window.__fuzoraLastSkinTexMap = window.__fuzoraLastSkinTexMap || new Map();
      window.__fuzoraLastSkinModelMap = window.__fuzoraLastSkinModelMap || new Map();
      canvases.forEach((canvas) => {
        if (!canvas.isConnected || canvas.offsetParent === null) return;
        const isPreviewCanvas = canvas === skinCanvas;
        const tex = getSkinTex(isPreviewCanvas);
        const svModel = isPreviewCanvas
          ? ((window.__fuzoraPendingSkin?.skinModel || getDraftSkinModel()) === 'slim' ? 'slim' : 'default')
          : (state.skinModel === 'slim' ? 'slim' : 'auto-detect');
        const fallbackSize = canvas === bannerSkinCanvas ? 220 : 180;
        const fallbackHeight = canvas === bannerSkinCanvas ? 220 : 240;
        const w = (canvas.clientWidth > 0 ? canvas.clientWidth : Number(canvas.getAttribute('width'))) || fallbackSize;
        const h = (canvas.clientHeight > 0 ? canvas.clientHeight : Number(canvas.getAttribute('height'))) || fallbackHeight;
        let viewer = window.__fuzoraSkinViewers.get(canvas);
        if (!viewer) {
          try {
            viewer = new sv3d.SkinViewer({ canvas, width: w, height: h, model: svModel });
            viewer.playerObject.rotation.y = 0;
            viewer.autoRotate = true;
            viewer.autoRotateSpeed = 0.6;
            viewer.zoom = 0.68;
            window.__fuzoraSkinViewers.set(canvas, viewer);
            window.__fuzoraLastSkinTexMap.set(canvas, tex);
            window.__fuzoraLastSkinModelMap.set(canvas, svModel);
            loadCorsTexture(canvas, viewer, tex, svModel);
          } catch (err) {
            console.error('[profile:skinview3d]', err);
          }
        } else {
          if (w > 0 && h > 0) viewer.setSize(w, h);
          viewer.zoom = 0.68;
          const prevTex = window.__fuzoraLastSkinTexMap.get(canvas);
          const prevModel = window.__fuzoraLastSkinModelMap.get(canvas);
          if (prevTex !== tex || prevModel !== svModel) {
            loadCorsTexture(canvas, viewer, tex, svModel);
            window.__fuzoraLastSkinTexMap.set(canvas, tex);
            window.__fuzoraLastSkinModelMap.set(canvas, svModel);
          }
          if (typeof viewer.render === 'function') viewer.render();
        }
      });
    };

    if (window.skinview3d) {
      applyToViewer(window.skinview3d);
    } else if (!window.__skinview3dLoading) {
      window.__skinview3dLoading = true;
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/skinview3d@3.4.1/bundles/skinview3d.bundle.js';
      script.onload = () => {
        window.__skinview3dLoading = false;
        if (window.skinview3d) applyToViewer(window.skinview3d);
      };
      script.onerror = () => { window.__skinview3dLoading = false; };
      document.head.appendChild(script);
    }
  }

  window.__fuzoraRenderSkin3d = () => requestAnimationFrame(renderSkin3d);

  return { updateSkinCooldownUI, getSkinCooldownRemaining, renderSkin3d, syncSlider };
}
