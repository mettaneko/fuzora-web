import { apiRequest, showToast } from './api.js';
import { applyNickStyle, applySiteAccentColor } from './header-card.js';
import { ensureActiveSlider, ensureGlideHoverSlider, observeSlider, positionSlider } from '../sliders.js';
import {
  BADGE_CATALOG,
  clampAccentLightness,
  COLOR_PRESETS,
  createBadgeIcon,
  DEFAULT_ACCENT_COLOR,
  isImageBadge,
  OWN_ACCENT_STORAGE_KEY
} from './state.js';

export function normalizeHex(val, fallback) {
  const clean = String(val || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toLowerCase() : fallback;
}

function hexToHsv(hex) {
  const clean = normalizeHex(hex, '#e3e8fd');
  const r = parseInt(clean.slice(1, 3), 16) / 255;
  const g = parseInt(clean.slice(3, 5), 16) / 255;
  const b = parseInt(clean.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex(hh, ss, vv) {
  const f = (n) => {
    const k = (n + hh / 60) % 6;
    const c = vv - vv * ss * Math.max(Math.min(k, 4 - k, 1), 0);
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(5)}${f(3)}${f(1)}`;
}

function isMobileColorPickerDevice() {
  if (typeof window === 'undefined') return false;
  const coarsePointer = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const hasTouch = ('ontouchstart' in window) || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  const narrowScreen = window.innerWidth <= 768;
  return coarsePointer || (hasTouch && window.innerWidth <= 1024) || narrowScreen;
}

export function attachCustomColorPicker(inputEl, onPick, options = {}) {
  if (!inputEl) return;
  const clampAccent = Boolean(options.clampAccent);

  const handleNativeColor = () => {
    const raw = normalizeHex(inputEl.value, DEFAULT_ACCENT_COLOR);
    const clean = clampAccent ? clampAccentLightness(raw, 60) : raw;
    if (inputEl.value.toLowerCase() !== clean) {
      inputEl.value = clean;
    }
    onPick(clean);
  };

  inputEl.addEventListener('input', handleNativeColor);
  inputEl.addEventListener('change', handleNativeColor);

  inputEl.addEventListener('click', (e) => {
    if (isMobileColorPickerDevice()) {
      document.querySelectorAll('.fuzora-color-popover').forEach((n) => n.remove());
      return;
    }
    e.preventDefault();
    document.querySelectorAll('.fuzora-color-popover').forEach((n) => n.remove());

    const pop = document.createElement('div');
    pop.className = 'fuzora-color-popover';
    pop.style.cssText = [
      'position:fixed',
      'z-index:9999',
      'width:236px',
      'padding:12px',
      'background:#111113',
      'border:1px solid rgba(255,255,255,0.12)',
      'border-radius:14px',
      'box-shadow:0 18px 48px rgba(0,0,0,0.65)',
      'color:#fff'
    ].join(';');

    const rect = inputEl.getBoundingClientRect();
    pop.style.left = `${Math.min(window.innerWidth - 252, Math.max(12, rect.left))}px`;
    pop.style.top = `${Math.min(window.innerHeight - 300, rect.bottom + 8)}px`;

    const svWrap = document.createElement('div');
    svWrap.style.cssText = 'position:relative;width:212px;height:140px;border-radius:8px;overflow:hidden;cursor:crosshair;';

    const sv = document.createElement('canvas');
    sv.width = 212;
    sv.height = 140;
    sv.style.display = 'block';

    const reticle = document.createElement('div');
    reticle.style.cssText = 'position:absolute;width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px rgba(0,0,0,0.7);transform:translate(-50%,-50%);pointer-events:none;';
    svWrap.append(sv, reticle);

    const hueWrap = document.createElement('div');
    hueWrap.style.cssText = 'position:relative;margin-top:10px;height:12px;border-radius:999px;cursor:ew-resize;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);';

    const hueThumb = document.createElement('div');
    hueThumb.style.cssText = 'position:absolute;top:50%;width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px rgba(0,0,0,0.7);transform:translate(-50%,-50%);pointer-events:none;';
    hueWrap.appendChild(hueThumb);

    const initHsv = hexToHsv(inputEl.value || DEFAULT_ACCENT_COLOR);
    let h = initHsv.h;
    let s = initHsv.s;
    let v = clampAccent ? Math.max(0.55, initHsv.v) : initHsv.v;

    function currentHex() {
      const raw = hsvToHex(h, s, v);
      return clampAccent ? clampAccentLightness(raw, 60) : raw;
    }

    function updateMarkers() {
      reticle.style.left = `${Math.round(s * 1000) / 10}%`;
      const vPos = clampAccent ? (1 - v) / 0.45 : 1 - v;
      reticle.style.top = `${Math.max(0, Math.min(100, Math.round(vPos * 1000) / 10))}%`;
      hueThumb.style.left = `${Math.max(0, Math.min(100, Math.round((h / 360) * 1000) / 10))}%`;
      hueThumb.style.background = `hsl(${h}, 100%, 50%)`;
    }

    function drawSV() {
      const c = sv.getContext('2d');
      c.fillStyle = `hsl(${h}, 100%, 50%)`;
      c.fillRect(0, 0, sv.width, sv.height);
      const wg = c.createLinearGradient(0, 0, sv.width, 0);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = wg;
      c.fillRect(0, 0, sv.width, sv.height);
      const bg = c.createLinearGradient(0, 0, 0, sv.height);
      bg.addColorStop(0, 'rgba(0,0,0,0)');
      bg.addColorStop(1, clampAccent ? 'rgba(0,0,0,0.45)' : '#000000');
      c.fillStyle = bg;
      c.fillRect(0, 0, sv.width, sv.height);
    }

    const hexRow = document.createElement('div');
    hexRow.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:10px;';
    const hexInput = document.createElement('input');
    hexInput.type = 'text';
    hexInput.maxLength = 7;
    hexInput.className = 'profile-input';
    hexInput.style.cssText = 'flex:1;min-width:0;padding:6px 8px;font-size:12px;font-family:monospace;';
    hexInput.value = currentHex();

    const applyColor = (hex) => {
      const clean = clampAccent ? clampAccentLightness(hex, 60) : hex;
      inputEl.value = clean;
      hexInput.value = clean;
      updateMarkers();
      onPick(clean);
    };

    hexInput.addEventListener('change', () => {
      const next = normalizeHex(hexInput.value, currentHex());
      const parsed = hexToHsv(next);
      h = parsed.h;
      s = parsed.s;
      v = clampAccent ? Math.max(0.55, parsed.v) : parsed.v;
      drawSV();
      applyColor(next);
    });
    hexRow.appendChild(hexInput);

    if ('EyeDropper' in window) {
      const eyeBtn = document.createElement('button');
      eyeBtn.type = 'button';
      eyeBtn.className = 'profile-btn';
      eyeBtn.textContent = 'Пипетка';
      eyeBtn.style.cssText = 'padding:6px 8px;font-size:11px;';
      eyeBtn.addEventListener('click', async () => {
        try {
          const res = await new window.EyeDropper().open();
          if (res?.sRGBHex) {
            const parsed = hexToHsv(res.sRGBHex);
            h = parsed.h;
            s = parsed.s;
            v = clampAccent ? Math.max(0.55, parsed.v) : parsed.v;
            drawSV();
            applyColor(res.sRGBHex.toLowerCase());
          }
        } catch {}
      });
      hexRow.appendChild(eyeBtn);
    }

    const presetsRow = document.createElement('div');
    presetsRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;';
    COLOR_PRESETS.slice(0, 8).forEach((preset) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.title = preset.name;
      dot.style.cssText = `width:18px;height:18px;border-radius:50%;border:none;background:${preset.hex};cursor:pointer;padding:0;`;
      dot.addEventListener('click', () => {
        const parsed = hexToHsv(preset.hex);
        h = parsed.h;
        s = parsed.s;
        v = clampAccent ? Math.max(0.55, parsed.v) : parsed.v;
        drawSV();
        applyColor(preset.hex);
      });
      presetsRow.appendChild(dot);
    });

    const pickSV = (ev) => {
      const r = sv.getBoundingClientRect();
      s = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      const yRatio = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      v = clampAccent ? 1 - yRatio * 0.45 : 1 - yRatio;
      applyColor(currentHex());
    };
    svWrap.addEventListener('pointerdown', (ev) => {
      svWrap.setPointerCapture(ev.pointerId);
      pickSV(ev);
      const onMove = (m) => pickSV(m);
      const onUp = () => {
        svWrap.removeEventListener('pointermove', onMove);
        svWrap.removeEventListener('pointerup', onUp);
      };
      svWrap.addEventListener('pointermove', onMove);
      svWrap.addEventListener('pointerup', onUp);
    });

    const pickHue = (ev) => {
      const r = hueWrap.getBoundingClientRect();
      h = Math.max(0, Math.min(360, ((ev.clientX - r.left) / r.width) * 360));
      drawSV();
      applyColor(currentHex());
    };
    hueWrap.addEventListener('pointerdown', (ev) => {
      hueWrap.setPointerCapture(ev.pointerId);
      pickHue(ev);
      const onMove = (m) => pickHue(m);
      const onUp = () => {
        hueWrap.removeEventListener('pointermove', onMove);
        hueWrap.removeEventListener('pointerup', onUp);
      };
      hueWrap.addEventListener('pointermove', onMove);
      hueWrap.addEventListener('pointerup', onUp);
    });

    drawSV();
    updateMarkers();
    pop.append(svWrap, hueWrap, hexRow, presetsRow);
    document.body.appendChild(pop);

    const popRect = pop.getBoundingClientRect();
    if (rect.bottom + 8 + popRect.height > window.innerHeight - 12 && rect.top - popRect.height - 8 >= 12) {
      pop.style.top = `${rect.top - popRect.height - 8}px`;
    } else {
      pop.style.top = `${Math.max(12, Math.min(window.innerHeight - popRect.height - 12, rect.bottom + 8))}px`;
    }

    const onDocDown = (ev) => {
      if (!pop.contains(ev.target) && ev.target !== inputEl) {
        pop.remove();
        document.removeEventListener('mousedown', onDocDown);
      }
    };
    setTimeout(() => document.addEventListener('mousedown', onDocDown), 0);
  });
}

export function initColors(ctx) {
  const primaryPicker = document.getElementById('colorPrimaryPicker');
  const primaryHex = document.getElementById('colorPrimaryHex');
  const secondaryPicker = document.getElementById('colorSecondaryPicker');
  const secondaryHex = document.getElementById('colorSecondaryHex');
  const secondaryBox = document.getElementById('colorSecondaryBox');
  const badgeColorPicker = document.getElementById('badgeColorPicker');
  const badgeColorHex = document.getElementById('badgeColorHex');
  const saveBadgeColorBtn = document.getElementById('saveBadgeColorBtn');
  const saveColorBtn = document.getElementById('saveColorBtn');
  const colorPresetsEl = document.getElementById('colorSwatches');
  const siteAccentPicker = document.getElementById('siteAccentPicker');
  const siteAccentHex = document.getElementById('siteAccentHex');
  const saveSiteAccentBtn = document.getElementById('saveSiteAccentBtn');
  const resetSiteAccentBtn = document.getElementById('resetSiteAccentBtn');
  const roleColorPicker = document.getElementById('roleColorPicker');
  const roleColorHex = document.getElementById('roleColorHex');
  const saveRoleColorBtn = document.getElementById('saveRoleColorBtn');
  const publicStyleBox = document.getElementById('publicStyleBox');

  if (colorPresetsEl) {
    const frag = document.createDocumentFragment();
    COLOR_PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch';
      btn.style.background = preset.hex;
      btn.title = preset.name;
      btn.setAttribute('aria-label', preset.name);
      btn.addEventListener('click', () => {
        ctx.getState().colorPrimary = preset.hex;
        ctx.render();
      });
      frag.appendChild(btn);
    });
    colorPresetsEl.replaceChildren(frag);
  }

  const modeSwitch = document.getElementById('colorModeSwitch');
  const modeSlider = ensureActiveSlider(modeSwitch);
  if (modeSwitch) {
    ensureGlideHoverSlider(modeSwitch, '.deck-switch-btn', false);
  }
  let skipSyncUntil = 0;
  const syncSlider = (animate = false) => {
    if (!animate && Date.now() < skipSyncUntil) return;
    if (modeSwitch && modeSlider) {
      positionSlider(modeSwitch, modeSlider, '.deck-switch-btn.is-active', animate);
    }
  };
  observeSlider(modeSwitch, () => syncSlider(false));
  syncSlider(false);

  const triggerContentEnter = (elNode) => {
    if (!elNode) return;
    elNode.classList.remove('is-content-entering');
    void elNode.offsetWidth;
    elNode.classList.add('is-content-entering');
  };

  document.querySelectorAll('[data-color-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.getState().colorMode = btn.dataset.colorMode;
      document.querySelectorAll('[data-color-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      skipSyncUntil = Date.now() + 260;
      syncSlider(true);
      ctx.render();
      triggerContentEnter(secondaryBox || secondaryPicker?.closest('.color-input-box'));
      triggerContentEnter(document.querySelector('[data-profile-panel="colors"] .mc-chat-preview'));
    });
  });

  attachCustomColorPicker(primaryPicker, (hex) => { ctx.getState().colorPrimary = hex; ctx.render(); });
  attachCustomColorPicker(secondaryPicker, (hex) => { ctx.getState().colorSecondary = hex; ctx.render(); });
  attachCustomColorPicker(badgeColorPicker, (hex) => { ctx.getState().badgeColor = hex; ctx.render(); });
  attachCustomColorPicker(siteAccentPicker, (hex) => {
    const clamped = clampAccentLightness(hex, 60);
    ctx.getState().accentColor = clamped;
    applySiteAccentColor(clamped);
    renderColors();
  }, { clampAccent: true });
  attachCustomColorPicker(roleColorPicker, (hex) => {
    ctx.getState().roleColor = hex;
    renderColors();
  });

  const adminRoleColorInput = document.getElementById('adminRoleColor');
  if (adminRoleColorInput) {
    attachCustomColorPicker(adminRoleColorInput, (hex) => { adminRoleColorInput.value = hex; });
  }

  primaryHex?.addEventListener('change', (e) => {
    const state = ctx.getState();
    state.colorPrimary = normalizeHex(e.target.value, state.colorPrimary);
    ctx.render();
  });
  secondaryHex?.addEventListener('change', (e) => {
    const state = ctx.getState();
    state.colorSecondary = normalizeHex(e.target.value, state.colorSecondary);
    ctx.render();
  });
  badgeColorHex?.addEventListener('change', (e) => {
    const state = ctx.getState();
    state.badgeColor = normalizeHex(e.target.value, state.badgeColor || '#e3e8fd');
    ctx.render();
  });
  siteAccentHex?.addEventListener('change', (e) => {
    const clamped = clampAccentLightness(normalizeHex(e.target.value, DEFAULT_ACCENT_COLOR), 60);
    ctx.getState().accentColor = clamped;
    applySiteAccentColor(clamped);
    renderColors();
  });
  roleColorHex?.addEventListener('change', (e) => {
    const state = ctx.getState();
    state.roleColor = normalizeHex(e.target.value, state.roleColor || '#e3e8fd');
    renderColors();
  });

  document.querySelectorAll('[data-accent-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const clamped = clampAccentLightness(btn.dataset.accentPreset || DEFAULT_ACCENT_COLOR, 60);
      ctx.getState().accentColor = clamped;
      applySiteAccentColor(clamped);
      renderColors();
    });
  });

  saveColorBtn?.addEventListener('click', async () => {
    const state = ctx.getState();
    ctx.saveDemo();
    if (state.demo) {
      ctx.flashButton(saveColorBtn, true);
      showToast('Цвет ника сохранён (предпросмотр)');
      return;
    }
    try {
      const p = normalizeHex(state.colorPrimary, '#e3e8fd');
      const s = normalizeHex(state.colorSecondary, '#b277ff');
      const mode = state.colorMode === 'gradient' ? 'gradient' : 'solid';
      state.colorStops = [p, s];
      await apiRequest('/api/profile/color', {
        method: 'POST',
        body: JSON.stringify({
          colorMode: mode,
          colorPrimary: p,
          colorSecondary: s,
          colorStops: [p, s]
        })
      });
      ctx.flashButton(saveColorBtn, true);
      showToast('Цвет ника сохранён и синхронизирован с сервером!');
    } catch (err) {
      ctx.flashButton(saveColorBtn, false);
      showToast(`Ошибка: ${err.message}`);
    }
  });

  saveBadgeColorBtn?.addEventListener('click', async () => {
    const state = ctx.getState();
    if (state.demo) {
      ctx.flashButton(saveBadgeColorBtn, true);
      showToast('Цвет бейджа сохранён (предпросмотр)');
      return;
    }
    try {
      await apiRequest('/api/profile/badge-color', {
        method: 'POST',
        body: JSON.stringify({ badgeColor: state.badgeColor || '#e3e8fd' })
      });
      ctx.flashButton(saveBadgeColorBtn, true);
      showToast('Цвет бейджика сохранён!');
    } catch (err) {
      ctx.flashButton(saveBadgeColorBtn, false);
      showToast(`Ошибка: ${err.message}`);
    }
  });

  saveSiteAccentBtn?.addEventListener('click', async () => {
    const state = ctx.getState();
    const accent = clampAccentLightness(state.accentColor || DEFAULT_ACCENT_COLOR, 60);
    state.accentColor = accent;
    localStorage.setItem(OWN_ACCENT_STORAGE_KEY, accent);
    applySiteAccentColor(accent);
    if (state.demo) {
      ctx.flashButton(saveSiteAccentBtn, true);
      showToast('Акцент сайта сохранён (предпросмотр)');
      return;
    }
    try {
      await apiRequest('/api/profile/accent-color', {
        method: 'POST',
        body: JSON.stringify({ accentColor: accent })
      });
      ctx.flashButton(saveSiteAccentBtn, true);
      showToast('Акцент сайта сохранён!');
    } catch (err) {
      ctx.flashButton(saveSiteAccentBtn, false);
      showToast(`Ошибка: ${err.message}`);
    }
  });

  resetSiteAccentBtn?.addEventListener('click', async () => {
    const state = ctx.getState();
    state.accentColor = '';
    localStorage.removeItem(OWN_ACCENT_STORAGE_KEY);
    applySiteAccentColor(null);
    renderColors();
    if (!state.demo) {
      try {
        await apiRequest('/api/profile/accent-color', {
          method: 'POST',
          body: JSON.stringify({ accentColor: '' })
        });
      } catch {}
    }
    showToast('Акцент сайта сброшен');
  });

  saveRoleColorBtn?.addEventListener('click', async () => {
    const state = ctx.getState();
    const roleColor = normalizeHex(state.roleColor, '#e3e8fd');
    if (state.demo) {
      ctx.flashButton(saveRoleColorBtn, true);
      showToast('Цвет роли сохранён (предпросмотр)');
      return;
    }
    try {
      await apiRequest('/api/profile/role-color', {
        method: 'POST',
        body: JSON.stringify({ roleColor })
      });
      ctx.flashButton(saveRoleColorBtn, true);
      showToast('Цвет роли сохранён!');
    } catch (err) {
      ctx.flashButton(saveRoleColorBtn, false);
      showToast(`Ошибка: ${err.message}`);
    }
  });

  function renderColors() {
    const state = ctx.getState();
    const isGradient = state.colorMode === 'gradient';
    document.querySelectorAll('[data-color-mode]').forEach((btn) => {
      const active = btn.dataset.colorMode === (isGradient ? 'gradient' : 'solid');
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    syncSlider(false);

    const secBox = secondaryBox || secondaryPicker?.closest('.color-input-box');
    if (secBox) secBox.hidden = !isGradient;

    const p = normalizeHex(state.colorPrimary, '#e3e8fd');
    const s = normalizeHex(state.colorSecondary, '#b277ff');
    const b = normalizeHex(state.badgeColor, '#e3e8fd');
    const a = normalizeHex(state.accentColor, DEFAULT_ACCENT_COLOR);
    const r = normalizeHex(state.roleColor, '#e3e8fd');

    if (primaryPicker) primaryPicker.value = p;
    if (primaryHex) primaryHex.value = p;
    if (secondaryPicker) secondaryPicker.value = s;
    if (secondaryHex) secondaryHex.value = s;
    if (badgeColorPicker) badgeColorPicker.value = b;
    if (badgeColorHex) badgeColorHex.value = b;
    if (siteAccentPicker) siteAccentPicker.value = a;
    if (siteAccentHex) siteAccentHex.value = a;
    if (roleColorPicker) roleColorPicker.value = r;
    if (roleColorHex) roleColorHex.value = r;

    const chatNick = document.getElementById('chatPreviewNick');
    if (chatNick) {
      chatNick.textContent = state.nickname || 'Player';
      applyNickStyle(chatNick, state);
    }
    const chatBadge = document.getElementById('chatPreviewBadge');
    if (chatBadge) {
      chatBadge.replaceChildren();
      const badgeObj = state.activeBadge ? BADGE_CATALOG.find((item) => item.id === state.activeBadge) : null;
      if (badgeObj && badgeObj.id) {
        chatBadge.appendChild(createBadgeIcon(badgeObj.icon, isImageBadge(badgeObj)));
        chatBadge.style.color = isImageBadge(badgeObj) ? '#ffffff' : b;
      }
    }

    if (publicStyleBox) {
      if (!state.isPublicView || state.notFound || state.isPrivateView) {
        publicStyleBox.replaceChildren();
      } else {
        const makeCopyChip = (label, hex) => {
          const clean = normalizeHex(hex, '');
          if (!clean) return null;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'profile-btn';
          btn.style.cssText = 'display:inline-flex;align-items:center;gap:8px;padding:0.45rem 0.75rem;font-size:0.82rem;';
          const dot = document.createElement('span');
          dot.style.cssText = `width:14px;height:14px;border-radius:4px;background:${clean};border:1px solid rgba(255,255,255,0.25);flex-shrink:0;`;
          const txt = document.createElement('span');
          txt.textContent = `${label}: ${clean}`;
          btn.append(dot, txt);
          btn.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(clean);
              showToast(`Скопировано: ${clean}`);
            } catch {
              showToast(`HEX: ${clean}`);
            }
          });
          return btn;
        };

        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.6rem;margin-top:0.25rem;';
        const chips = [];
        if (isGradient) {
          chips.push(makeCopyChip('Цвет ника 1', p));
          chips.push(makeCopyChip('Цвет ника 2', s));
        } else {
          chips.push(makeCopyChip('Цвет ника', p));
        }
        if (state.accentColor) {
          chips.push(makeCopyChip('Акцент сайта', state.accentColor));
        }
        if (state.roleColor) {
          chips.push(makeCopyChip(`Роль (${state.role || 'Игрок'})`, state.roleColor));
        }
        chips.filter(Boolean).forEach((c) => wrap.appendChild(c));
        publicStyleBox.replaceChildren(wrap);
      }
    }
  }

  return { renderColors, syncSlider };
}
