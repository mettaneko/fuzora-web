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
        state.preferred2fa = method;
        ctx.saveDemo();
        ctx.render();
        if (!state.demo) {
          try {
            const updated = await apiRequest('/api/profile/2fa', {
              method: 'POST',
              body: JSON.stringify({ preferred2fa: method })
            });
            Object.assign(state, updated);
            ctx.render();
            const labels = { telegram: 'Telegram', discord: 'Discord', site: 'Сайт' };
            showToast(`Канал 2FA: ${labels[method] || method}`);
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

  function renderSecurity() {
    const state = ctx.getState();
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
      const currentMethod = state.preferred2fa || (state.tgLinked ? 'telegram' : (state.dcLinked ? 'discord' : 'site'));
      preferred2faGroup.querySelectorAll('[data-2fa-method]').forEach((btn) => {
        const m = btn.dataset['2faMethod'];
        const unavailable = (m === 'telegram' && !state.tgLinked) || (m === 'discord' && !state.dcLinked);
        btn.disabled = unavailable;
        btn.classList.toggle('profile-btn--primary', m === currentMethod);
        btn.title = unavailable ? 'Привяжите этот аккаунт ниже' : '';
      });
      if (preferred2faDesc) {
        const labels = { telegram: 'Telegram-бота', discord: 'Discord-бота', site: 'сайт (личный кабинет)' };
        preferred2faDesc.textContent = `Сейчас подтверждения отправляются через: ${labels[currentMethod] || 'сайт'}.`;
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
