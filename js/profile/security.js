import { API_BASE, apiRequest, getToken, logoutUser, showToast } from './api.js';

export function initSecurity(ctx) {
  const changeNickForm = document.getElementById('changeNickForm');
  const changeNickInput = document.getElementById('changeNickInput');
  const toggle2faBtn = document.getElementById('toggle2faBtn');
  const preferred2faGroup = document.getElementById('preferred2faGroup');
  const preferred2faDesc = document.getElementById('preferred2faDesc');
  const loginNotifyChannelsGroup = document.getElementById('loginNotifyChannels');
  const loginNotifyDesc = document.getElementById('loginNotifyDesc');
  const togglePrivacyBtn = document.getElementById('togglePrivacyBtn');
  const toggleHideNickHistoryBtn = document.getElementById('toggleHideNickHistoryBtn');
  const toggleHideDiscordBtn = document.getElementById('toggleHideDiscordBtn');
  const toggleHideTelegramBtn = document.getElementById('toggleHideTelegramBtn');
  const clearNickHistoryBtn = document.getElementById('profileClearNickHistoryBtn');
  const profileLogoutBtn = document.getElementById('profileLogoutBtn');

  const linkDiscordBtn = document.getElementById('linkDiscordBtn');
  const unlinkDiscordBtn = document.getElementById('unlinkDiscordBtn');
  const linkTelegramBtn = document.getElementById('linkTelegramBtn');
  const telegramLinkDesc = document.getElementById('telegramLinkDesc');
  const unlinkTelegramBtn = document.getElementById('unlinkTelegramBtn');

  const pending2faCard = document.getElementById('pending2faCard');
  const pending2faDesc = document.getElementById('pending2faDesc');
  const allow2faBtn = document.getElementById('allow2faBtn');
  const deny2faBtn = document.getElementById('deny2faBtn');
  const pending2faTtlGroup = document.getElementById('pending2faTtlGroup');
  const pending2faTrustCheckbox = document.getElementById('pending2faTrustCheckbox');
  const trustedIpsList = document.getElementById('trustedIpsList');
  const refreshIpsBtn = document.getElementById('refreshIpsBtn');

  let selected2faTtl = 24;

  function syncPending2faTtlUi() {
    if (!pending2faTtlGroup) return;
    const trusted = Boolean(pending2faTrustCheckbox?.checked);
    pending2faTtlGroup.classList.toggle('is-disabled', trusted);
    pending2faTtlGroup.querySelectorAll('[data-2fa-ttl]').forEach((btn) => {
      const val = Number(btn.dataset['2faTtl']);
      btn.disabled = trusted;
      btn.classList.toggle('profile-btn--primary', !trusted && val === selected2faTtl);
    });
  }

  if (pending2faTtlGroup) {
    pending2faTtlGroup.querySelectorAll('[data-2fa-ttl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset['2faTtl']);
        if (val >= 12 && val <= 72) {
          selected2faTtl = val;
          syncPending2faTtlUi();
        }
      });
    });
  }

  if (pending2faTrustCheckbox) {
    pending2faTrustCheckbox.addEventListener('change', syncPending2faTtlUi);
  }

  async function resolveSite2fa(allow) {
    const state = ctx.getState();
    if (state.demo || state.isPublicView) return;
    if (allow2faBtn) allow2faBtn.disabled = true;
    if (deny2faBtn) deny2faBtn.disabled = true;
    try {
      const isTrusted = allow ? Boolean(pending2faTrustCheckbox?.checked) : false;
      const ttlHours = allow ? selected2faTtl : 24;
      const res = await apiRequest('/api/profile/2fa-resolve', {
        method: 'POST',
        body: JSON.stringify({ allow, isTrusted, ttlHours })
      });
      state.pendingLogin = null;
      if (Array.isArray(res?.trustedIps)) {
        state.trustedIps = res.trustedIps;
      }
      if (pending2faTrustCheckbox) pending2faTrustCheckbox.checked = false;
      syncPending2faTtlUi();
      ctx.render();
      if (res?.alreadyResolved) {
        showToast('Запрос уже был обработан в другом канале');
      } else if (allow) {
        showToast(isTrusted ? 'Вход разрешён, IP добавлен в доверенные' : `Вход разрешён (IP на ${ttlHours} ч.)`);
      } else {
        showToast('Вход отклонён');
      }
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    } finally {
      if (allow2faBtn) allow2faBtn.disabled = false;
      if (deny2faBtn) deny2faBtn.disabled = false;
    }
  }

  allow2faBtn?.addEventListener('click', () => resolveSite2fa(true));
  deny2faBtn?.addEventListener('click', () => resolveSite2fa(false));

  refreshIpsBtn?.addEventListener('click', async () => {
    const state = ctx.getState();
    if (state.demo || state.isPublicView) return;
    try {
      const res = await apiRequest('/api/profile/ips');
      if (Array.isArray(res?.ips)) {
        state.trustedIps = res.ips;
        ctx.render();
        showToast('Список IP обновлён');
      }
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  const tok = getToken();
  if (linkDiscordBtn) {
    linkDiscordBtn.href = tok
      ? `${API_BASE}/api/auth/discord/link?token=${encodeURIComponent(tok)}`
      : `${API_BASE}/api/auth/discord`;
  }
  if (linkTelegramBtn) {
    linkTelegramBtn.href = tok
      ? `${API_BASE}/api/auth/telegram/link?token=${encodeURIComponent(tok)}`
      : `${API_BASE}/api/auth/telegram`;
  }

  async function handleUnlinkProvider(provider, label) {
    const state = ctx.getState();
    if (state.demo) return;
    const linkedCount = [state.dcLinked, state.tgLinked].filter(Boolean).length;
    if (linkedCount <= 1) {
      showToast('Нельзя отвязать единственный способ входа');
      return;
    }
    try {
      const updated = await apiRequest('/api/profile/unlink', {
        method: 'POST',
        body: JSON.stringify({ provider })
      });
      Object.assign(state, updated);
      ctx.render();
      showToast(`${label} отвязан`);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  }

  unlinkDiscordBtn?.addEventListener('click', () => handleUnlinkProvider('discord', 'Discord'));
  unlinkTelegramBtn?.addEventListener('click', () => handleUnlinkProvider('telegram', 'Telegram'));

  if (changeNickForm) {
    changeNickForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const state = ctx.getState();
      const newNick = changeNickInput ? changeNickInput.value.trim() : '';
      if (!/^[A-Za-z0-9_]{3,16}$/.test(newNick)) {
        showToast('Ник: 3-16 символов (латиница, цифры, _)');
        return;
      }
      if (newNick.toLowerCase() === String(state.nickname || '').toLowerCase()) {
        showToast('Это уже ваш текущий ник');
        return;
      }

      if (state.demo) {
        if (!Array.isArray(state.nickHistory)) state.nickHistory = [];
        state.nickHistory.push({
          oldNick: state.nickname,
          newNick,
          changedAt: Date.now()
        });
        state.nickname = newNick;
        if (!state.skinHeadUrl && !state.skinDataUrl) state.skinName = newNick;
        if (changeNickInput) changeNickInput.value = '';
        ctx.saveDemo();
        ctx.render();
        showToast(`Ник изменён на ${newNick}`);
        return;
      }

      try {
        const updated = await apiRequest('/api/profile/change-nick', {
          method: 'POST',
          body: JSON.stringify({ nickname: newNick })
        });
        Object.assign(state, updated);
        localStorage.setItem('fuzora_my_nick', state.nickname);
        if (changeNickInput) changeNickInput.value = '';
        ctx.render();
        ctx.flashButton(document.getElementById('changeNickBtn'), true);
        showToast(`Ник изменён на ${state.nickname}`);
      } catch (err) {
        ctx.flashButton(document.getElementById('changeNickBtn'), false);
        showToast(`Ошибка: ${err.message}`);
      }
    });
  }

  if (togglePrivacyBtn) {
    togglePrivacyBtn.addEventListener('click', async () => {
      const state = ctx.getState();
      state.isPrivate = !state.isPrivate;
      ctx.saveDemo();
      ctx.render();
      if (!state.demo) {
        try {
          await apiRequest('/api/profile/privacy', {
            method: 'POST',
            body: JSON.stringify({ isPrivate: state.isPrivate })
          });
          showToast(state.isPrivate ? 'Профиль скрыт от других игроков' : 'Профиль снова открыт');
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        }
      }
    });
  }

  if (toggleHideNickHistoryBtn) {
    toggleHideNickHistoryBtn.addEventListener('click', async () => {
      const state = ctx.getState();
      state.hideNickHistory = !state.hideNickHistory;
      ctx.saveDemo();
      ctx.render();
      if (!state.demo) {
        try {
          await apiRequest('/api/profile/nick-history-privacy', {
            method: 'POST',
            body: JSON.stringify({ hideNickHistory: state.hideNickHistory })
          });
          showToast(state.hideNickHistory ? 'История прошлых никнеймов скрыта' : 'История прошлых никнеймов видна всем');
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        }
      }
    });
  }

  if (toggleHideDiscordBtn) {
    toggleHideDiscordBtn.addEventListener('click', async () => {
      const state = ctx.getState();
      state.hideDiscord = !state.hideDiscord;
      ctx.saveDemo();
      ctx.render();
      if (!state.demo) {
        try {
          const updated = await apiRequest('/api/profile/socials-privacy', {
            method: 'POST',
            body: JSON.stringify({ hideDiscord: state.hideDiscord })
          });
          Object.assign(state, updated);
          ctx.render();
          showToast(state.hideDiscord ? 'Discord скрыт от других игроков' : 'Discord снова виден всем');
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        }
      }
    });
  }

  if (toggleHideTelegramBtn) {
    toggleHideTelegramBtn.addEventListener('click', async () => {
      const state = ctx.getState();
      state.hideTelegram = !state.hideTelegram;
      ctx.saveDemo();
      ctx.render();
      if (!state.demo) {
        try {
          const updated = await apiRequest('/api/profile/socials-privacy', {
            method: 'POST',
            body: JSON.stringify({ hideTelegram: state.hideTelegram })
          });
          Object.assign(state, updated);
          ctx.render();
          showToast(state.hideTelegram ? 'Telegram скрыт от других игроков' : 'Telegram снова виден всем');
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        }
      }
    });
  }

  if (clearNickHistoryBtn) {
    let clearConfirmTimer = null;
    const resetClearConfirm = () => {
      clearTimeout(clearConfirmTimer);
      delete clearNickHistoryBtn.dataset.confirming;
      clearNickHistoryBtn.classList.remove('is-confirming');
      clearNickHistoryBtn.textContent = 'Очистить историю';
    };
    clearNickHistoryBtn.addEventListener('click', async () => {
      const state = ctx.getState();
      if (state.isPublicView) return;
      if (!clearNickHistoryBtn.dataset.confirming) {
        clearNickHistoryBtn.dataset.confirming = '1';
        clearNickHistoryBtn.classList.add('is-confirming');
        clearNickHistoryBtn.textContent = 'Точно очистить?';
        clearTimeout(clearConfirmTimer);
        clearConfirmTimer = setTimeout(resetClearConfirm, 4000);
        return;
      }
      resetClearConfirm();
      if (state.demo) {
        state.nickHistory = [];
        ctx.saveDemo();
        ctx.render();
        showToast('История прошлых никнеймов очищена');
        return;
      }
      try {
        const updated = await apiRequest('/api/profile/nick-history', { method: 'DELETE' });
        Object.assign(state, updated, { nickHistory: [] });
        ctx.render();
        showToast('История прошлых никнеймов очищена');
      } catch (err) {
        showToast(`Ошибка: ${err.message}`);
      }
    });
  }

  if (toggle2faBtn) {
    toggle2faBtn.addEventListener('click', async () => {
      const state = ctx.getState();
      state.twoFactorEnabled = !state.twoFactorEnabled;
      ctx.saveDemo();
      ctx.render();
      if (!state.demo) {
        try {
          await apiRequest('/api/profile/2fa', {
            method: 'POST',
            body: JSON.stringify({ enabled: state.twoFactorEnabled })
          });
          showToast(state.twoFactorEnabled ? '2FA защита включена' : '2FA защита выключена');
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        }
      }
    });
  }

  if (preferred2faGroup) {
    const labels = { telegram: 'Telegram', discord: 'Discord', site: 'Сайт' };
    preferred2faGroup.querySelectorAll('[data-2fa-method]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const method = btn.dataset['2faMethod'];
        const state = ctx.getState();
        if (!method) return;
        if (method === 'telegram' && !state.tgLinked) {
          showToast('Сначала привяжите Telegram');
          return;
        }
        if (method === 'discord' && !state.dcLinked) {
          showToast('Сначала привяжите Discord');
          return;
        }
        const current = Array.isArray(state.twoFactorChannels) && state.twoFactorChannels.length
          ? [...state.twoFactorChannels]
          : [state.preferred2fa || 'site'];
        const next = current.includes(method)
          ? current.filter((c) => c !== method)
          : [...current, method];
        if (!next.length) {
          showToast('Должен остаться хотя бы один канал подтверждения 2FA');
          return;
        }
        state.twoFactorChannels = next;
        state.preferred2fa = next[0];
        ctx.saveDemo();
        ctx.render();
        if (!state.demo) {
          try {
            const updated = await apiRequest('/api/profile/2fa', {
              method: 'POST',
              body: JSON.stringify({ twoFactorChannels: next })
            });
            Object.assign(state, updated);
            ctx.render();
            showToast(`Каналы 2FA: ${next.map((c) => labels[c] || c).join(', ')}`);
          } catch (err) {
            showToast(`Ошибка: ${err.message}`);
          }
        }
      });
    });
  }

  if (loginNotifyChannelsGroup) {
    const channelLabels = { telegram: 'Telegram', discord: 'Discord', site: 'Сайт' };
    loginNotifyChannelsGroup.querySelectorAll('[data-notify-channel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const channel = btn.dataset.notifyChannel;
        const state = ctx.getState();
        if (!channel) return;
        if (channel === 'telegram' && !state.tgLinked) {
          showToast('Сначала привяжите Telegram');
          return;
        }
        if (channel === 'discord' && !state.dcLinked) {
          showToast('Сначала привяжите Discord');
          return;
        }
        const current = Array.isArray(state.loginNotifyChannels)
          ? [...state.loginNotifyChannels]
          : [];
        const next = current.includes(channel)
          ? current.filter((c) => c !== channel)
          : [...current, channel];
        state.loginNotifyChannels = next;
        state.loginNotifications = next.length > 0;
        ctx.saveDemo();
        ctx.render();
        if (!state.demo) {
          try {
            const updated = await apiRequest('/api/profile/2fa', {
              method: 'POST',
              body: JSON.stringify({ loginNotifyChannels: next })
            });
            Object.assign(state, updated);
            ctx.render();
            showToast(next.length
              ? `Уведомления о входах: ${next.map((c) => channelLabels[c] || c).join(', ')}`
              : 'Уведомления о входах выключены');
          } catch (err) {
            showToast(`Ошибка: ${err.message}`);
          }
        }
      });
    });
  }

  if (profileLogoutBtn) {
    profileLogoutBtn.addEventListener('click', () => {
      logoutUser();
    });
  }

  function formatRemainingTime(expiresAt) {
    const ms = Number(expiresAt) - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return 'Истёк';
    const totalMin = Math.ceil(ms / 60000);
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hours >= 1) {
      return mins > 0 ? `Истечёт через ${hours} ч ${mins} мин` : `Истечёт через ${hours} ч`;
    }
    return `Истечёт через ${mins} мин`;
  }

  function formatShortDate(ts) {
    if (!ts) return '—';
    try {
      return new Date(ts).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '—';
    }
  }

  function renderPending2fa(state) {
    if (!pending2faCard) return;
    const pending = !state.isPublicView && !state.demo ? state.pendingLogin : null;
    const active = Boolean(pending && pending.ip && (!pending.expiresAt || Number(pending.expiresAt) > Date.now()));
    pending2faCard.hidden = !active;
    if (!active) return;
    if (pending2faDesc) {
      const secLeft = pending.expiresAt ? Math.max(0, Math.ceil((Number(pending.expiresAt) - Date.now()) / 1000)) : 0;
      const timerNote = secLeft > 0 ? ` (осталось ${Math.floor(secLeft / 60)}:${String(secLeft % 60).padStart(2, '0')})` : '';
      pending2faDesc.innerHTML = `Попытка входа в игру с IP <code>${String(pending.ip).replace(/[<>&"]/g, '')}</code>${timerNote}. Это вы?`;
    }
    syncPending2faTtlUi();
  }

  function renderTrustedIps(state) {
    if (!trustedIpsList) return;
    const rawList = Array.isArray(state.trustedIps) ? state.trustedIps : [];
    const now = Date.now();
    const list = rawList.filter((item) => {
      if (!item || !item.ip) return false;
      const isTrusted = Boolean(item.is_trusted ?? item.isTrusted);
      const expiresAt = item.expires_at ?? item.expiresAt;
      if (!isTrusted && expiresAt && Number(expiresAt) <= now) return false;
      return true;
    });

    trustedIpsList.replaceChildren();
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'profile-ip-empty';
      empty.textContent = 'Нет активных подтверждённых IP-адресов. Они появятся здесь после первого входа через 2FA.';
      trustedIpsList.appendChild(empty);
      return;
    }

    list.forEach((item) => {
      const isTrusted = Boolean(item.is_trusted ?? item.isTrusted);
      const expiresAt = item.expires_at ?? item.expiresAt;
      const lastUsedAt = item.last_used_at ?? item.lastUsedAt ?? item.created_at ?? item.createdAt;

      const row = document.createElement('div');
      row.className = 'profile-ip-item';

      const info = document.createElement('div');
      info.className = 'profile-ip-info';

      const top = document.createElement('div');
      top.className = 'profile-ip-top';

      const ipCode = document.createElement('code');
      ipCode.className = 'profile-ip-addr';
      ipCode.textContent = item.ip;

      const badge = document.createElement('span');
      badge.className = isTrusted ? 'profile-ip-badge profile-ip-badge--trusted' : 'profile-ip-badge profile-ip-badge--temp';
      badge.textContent = isTrusted ? 'Доверенный' : 'Временный';

      top.append(ipCode, badge);

      const meta = document.createElement('div');
      meta.className = 'profile-ip-meta';
      const ttlText = isTrusted ? 'Постоянный доступ без срока' : formatRemainingTime(expiresAt);
      meta.textContent = `${ttlText} · Последний вход: ${formatShortDate(lastUsedAt)}`;

      info.append(top, meta);

      const actions = document.createElement('div');
      actions.className = 'profile-ip-actions';

      const trustBtn = document.createElement('button');
      trustBtn.type = 'button';
      trustBtn.className = isTrusted ? 'profile-btn profile-btn--xs' : 'profile-btn profile-btn--primary profile-btn--xs';
      trustBtn.textContent = isTrusted ? 'Сделать временным' : 'Сделать доверенным';
      trustBtn.addEventListener('click', async () => {
        if (state.demo) return;
        trustBtn.disabled = true;
        try {
          const res = await apiRequest('/api/profile/ips/trust', {
            method: 'POST',
            body: JSON.stringify({ ip: item.ip, isTrusted: !isTrusted, ttlHours: 24 })
          });
          if (Array.isArray(res?.ips)) state.trustedIps = res.ips;
          ctx.render();
          showToast(!isTrusted ? `IP ${item.ip} закреплён как доверенный` : `IP ${item.ip} переведён во временный (24ч)`);
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        } finally {
          trustBtn.disabled = false;
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'profile-btn profile-btn--danger profile-btn--xs';
      delBtn.textContent = 'Удалить';
      delBtn.addEventListener('click', async () => {
        if (state.demo) return;
        delBtn.disabled = true;
        try {
          const res = await apiRequest('/api/profile/ips', {
            method: 'DELETE',
            body: JSON.stringify({ ip: item.ip })
          });
          if (Array.isArray(res?.ips)) state.trustedIps = res.ips;
          ctx.render();
          showToast(`IP ${item.ip} удалён`);
        } catch (err) {
          showToast(`Ошибка: ${err.message}`);
        } finally {
          delBtn.disabled = false;
        }
      });

      actions.append(trustBtn, delBtn);
      row.append(info, actions);
      trustedIpsList.appendChild(row);
    });
  }

  function renderSecurity() {
    const state = ctx.getState();
    renderPending2fa(state);
    renderTrustedIps(state);
    if (togglePrivacyBtn) {
      togglePrivacyBtn.textContent = state.isPrivate ? 'Закрыт' : 'Открыт';
      togglePrivacyBtn.classList.toggle('profile-btn--danger', Boolean(state.isPrivate));
    }
    if (toggleHideNickHistoryBtn) {
      toggleHideNickHistoryBtn.textContent = state.hideNickHistory ? 'Скрыты' : 'Показывать';
      toggleHideNickHistoryBtn.classList.toggle('profile-btn--danger', Boolean(state.hideNickHistory));
    }
    if (toggleHideDiscordBtn) {
      toggleHideDiscordBtn.textContent = state.hideDiscord ? 'Скрыт' : 'Показывать';
      toggleHideDiscordBtn.classList.toggle('profile-btn--danger', Boolean(state.hideDiscord));
    }
    if (toggleHideTelegramBtn) {
      toggleHideTelegramBtn.textContent = state.hideTelegram ? 'Скрыт' : 'Показывать';
      toggleHideTelegramBtn.classList.toggle('profile-btn--danger', Boolean(state.hideTelegram));
    }

    if (toggle2faBtn) {
      toggle2faBtn.textContent = state.twoFactorEnabled ? 'Включено' : 'Выключено';
      toggle2faBtn.classList.toggle('profile-btn--danger', !state.twoFactorEnabled);
    }
    if (preferred2faGroup) {
      const selected2fa = Array.isArray(state.twoFactorChannels) && state.twoFactorChannels.length
        ? state.twoFactorChannels
        : [state.preferred2fa || (state.tgLinked ? 'telegram' : (state.dcLinked ? 'discord' : 'site'))];
      const labels = { telegram: 'Telegram', discord: 'Discord', site: 'Сайт' };
      preferred2faGroup.querySelectorAll('[data-2fa-method]').forEach((btn) => {
        const m = btn.dataset['2faMethod'];
        const unavailable = (m === 'telegram' && !state.tgLinked) || (m === 'discord' && !state.dcLinked);
        const active = selected2fa.includes(m) && !unavailable;
        btn.disabled = unavailable;
        btn.classList.toggle('profile-btn--primary', active);
        btn.title = unavailable ? 'Привяжите этот аккаунт ниже' : '';
      });
      if (preferred2faDesc) {
        const activeLabels = selected2fa
          .filter((c) => !((c === 'telegram' && !state.tgLinked) || (c === 'discord' && !state.dcLinked)))
          .map((c) => labels[c] || c);
        preferred2faDesc.textContent = `Подтверждения отправляются в: ${activeLabels.length ? activeLabels.join(', ') : 'Сайт'}. Можно выбрать несколько каналов — сработает первый ответ.`;
      }
    }
    if (loginNotifyChannelsGroup) {
      const selected = Array.isArray(state.loginNotifyChannels)
        ? state.loginNotifyChannels
        : (state.loginNotifications === false ? [] : ['site']);
      const labels = { telegram: 'Telegram', discord: 'Discord', site: 'Сайт' };
      loginNotifyChannelsGroup.querySelectorAll('[data-notify-channel]').forEach((btn) => {
        const channel = btn.dataset.notifyChannel;
        const active = selected.includes(channel);
        const unavailable = (channel === 'telegram' && !state.tgLinked) || (channel === 'discord' && !state.dcLinked);
        btn.disabled = unavailable;
        btn.classList.toggle('profile-btn--primary', active);
        btn.title = unavailable ? 'Привяжите этот аккаунт ниже' : '';
      });
      if (loginNotifyDesc) {
        loginNotifyDesc.textContent = selected.length
          ? `Уведомления отправляются в: ${selected.map((c) => labels[c] || c).join(', ')}. Можно включить несколько каналов.`
          : 'Уведомления о входах выключены. Выберите один или несколько каналов.';
      }
    }
    const pill2fa = document.getElementById('profile2faPill');
    if (pill2fa) {
      pill2fa.innerHTML = state.twoFactorEnabled
        ? '2FA: <span class="profile-2fa-on">Вкл</span>'
        : '2FA: <span class="profile-2fa-off">Выкл</span>';
    }
    if (linkDiscordBtn) linkDiscordBtn.hidden = Boolean(state.dcLinked);
    if (unlinkDiscordBtn) unlinkDiscordBtn.hidden = !state.dcLinked;
    if (linkTelegramBtn) linkTelegramBtn.hidden = Boolean(state.tgLinked);
    if (unlinkTelegramBtn) unlinkTelegramBtn.hidden = !state.tgLinked;
    if (telegramLinkDesc) {
      telegramLinkDesc.textContent = state.tgLinked
        ? (state.tgUsername ? `Привязан аккаунт @${state.tgUsername}.` : 'Telegram-аккаунт привязан к вашему профилю.')
        : 'Привяжите Telegram для быстрого входа на сайт и отображения статуса в профиле.';
    }
  }

  return { renderSecurity };
}
