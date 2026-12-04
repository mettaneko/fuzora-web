import { el } from '../sanitize.js';
import { apiRequest, showToast } from './api.js';
import { BADGE_CATALOG } from './state.js';

export function initAdmin(ctx) {
  const targetNickInput = document.getElementById('adminTargetNick');
  const badgeSelect = document.getElementById('adminBadgeSelect');
  const giveBadgeBtn = document.getElementById('adminGiveBadgeBtn');
  const takeBadgeBtn = document.getElementById('adminTakeBadgeBtn');
  const badgeCheckboxesEl = document.getElementById('adminBadgeCheckboxes');
  const giveSelectedBtn = document.getElementById('adminGiveSelectedBtn');
  const takeSelectedBtn = document.getElementById('adminTakeSelectedBtn');
  const giveBaseBtn = document.getElementById('adminGiveBaseBtn');
  const giveMtnBtn = document.getElementById('adminGiveMtnBtn');
  const giveAllBtn = document.getElementById('adminGiveAllBtn');
  let mergedBadgesList = [...BADGE_CATALOG.filter((b) => b.id)];
  const roleSelect = document.getElementById('adminRoleSelect');
  const roleColorInput = document.getElementById('adminRoleColor');
  const setRoleBtn = document.getElementById('adminSetRoleBtn');
  const modReasonInput = document.getElementById('adminModReason');
  const kickBtn = document.getElementById('adminKickBtn');
  const banBtn = document.getElementById('adminBanBtn');
  const unbanBtn = document.getElementById('adminUnbanBtn');
  const discordIdInput = document.getElementById('adminDiscordIdInput');
  const setDiscordIdBtn = document.getElementById('adminSetDiscordIdBtn');
  const telegramIdInput = document.getElementById('adminTelegramIdInput');
  const setTelegramIdBtn = document.getElementById('adminSetTelegramIdBtn');

  const dbRefreshBtn = document.getElementById('adminDbRefreshBtn');
  const dbDownloadBtn = document.getElementById('adminDbDownloadBtn');
  const dbEditJsonBtn = document.getElementById('adminDbEditJsonBtn');
  const dbSearchInput = document.getElementById('adminDbSearch');
  const dbTbody = document.getElementById('adminDbTbody');
  const dbJsonWrap = document.getElementById('adminDbJsonEditorWrap');
  const dbJsonTextarea = document.getElementById('adminDbJsonTextarea');
  const dbJsonCancelBtn = document.getElementById('adminDbJsonCancelBtn');
  const dbJsonSaveBtn = document.getElementById('adminDbJsonSaveBtn');

  let rawDb = null;
  let dbLoadedOnce = false;
  let dbLoading = false;

  function selectPlayerInForm(p) {
    if (!p) return;
    if (targetNickInput) targetNickInput.value = p.nickname || '';
    const resolvedRole = p.role || (p.lowerNick === 'mettaneko' ? 'Владелец' : 'Игрок');
    if (roleSelect && Array.from(roleSelect.options).some((o) => o.value === resolvedRole)) {
      roleSelect.value = resolvedRole;
    }
    if (roleColorInput) {
      const hex = /^#[0-9a-fA-F]{6}$/.test(p.roleColor || '') ? p.roleColor.toLowerCase() : '#e3e8fd';
      roleColorInput.value = hex;
    }
    if (discordIdInput) discordIdInput.value = p.dcId || '';
    if (telegramIdInput) telegramIdInput.value = p.tgId || '';
  }

  targetNickInput?.addEventListener('change', () => {
    const nick = String(targetNickInput.value || '').trim().toLowerCase();
    const playersObj = rawDb?.players || rawDb?.users || {};
    if (nick && playersObj[nick]) {
      selectPlayerInForm(playersObj[nick]);
    }
  });

  function populateBadgeSelect(extraBadges = []) {
    if (!badgeSelect) return;
    const byId = new Map();
    BADGE_CATALOG.filter((b) => b.id).forEach((b) => byId.set(b.id, b));
    if (Array.isArray(extraBadges)) {
      extraBadges.forEach((b) => {
        if (b && b.id && !byId.has(b.id)) byId.set(b.id, b);
      });
    }
    const frag = document.createDocumentFragment();
    Array.from(byId.values()).forEach((b) => {
      const opt = document.createElement('option');
      opt.value = b.id;
      const colLabels = { mettaneko: 'mettaneko', wypher: 'Wypher', standard: 'Стандарт' };
      const col = colLabels[b.collection] || b.collection || 'Стандарт';
      opt.textContent = `${b.name || b.id} (${col}${b.secret ? ', секретный' : ''})`;
      frag.appendChild(opt);
    });
    badgeSelect.replaceChildren(frag);
    mergedBadgesList = [...byId.values()];
    if (badgeCheckboxesEl) {
      const cbFrag = document.createDocumentFragment();
      mergedBadgesList.forEach((b) => {
        const lbl = document.createElement('label');
        lbl.style.cssText = 'display:inline-flex;align-items:center;gap:0.35rem;font-size:13px;cursor:pointer;';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = b.id;
        cb.dataset.collection = b.collection || 'standard';
        const span = document.createElement('span');
        span.textContent = b.name || b.id;
        lbl.append(cb, span);
        cbFrag.appendChild(lbl);
      });
      badgeCheckboxesEl.replaceChildren(cbFrag);
    }
  }

  function renderDbTable() {
    if (!dbTbody) return;
    if (!rawDb) {
      const tr = el('tr');
      const td = el('td', '', 'Загрузка...');
      td.colSpan = 7;
      td.style.textAlign = 'center';
      td.style.opacity = '0.7';
      tr.appendChild(td);
      dbTbody.replaceChildren(tr);
      return;
    }

    const playersObj = rawDb.players || rawDb.users || {};
    const q = String(dbSearchInput?.value || '').trim().toLowerCase();
    const list = Object.values(playersObj).filter((p) => {
      if (!q) return true;
      const hay = [
        p.nickname,
        p.role || 'Игрок',
        p.dcUsername,
        p.dcId,
        p.tgUsername,
        p.tgId
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });

    if (!list.length) {
      const tr = el('tr');
      const td = el('td', '', 'Игроки не найдены');
      td.colSpan = 7;
      td.style.textAlign = 'center';
      td.style.opacity = '0.7';
      tr.appendChild(td);
      dbTbody.replaceChildren(tr);
      return;
    }

    const frag = document.createDocumentFragment();
    list.forEach((p) => {
      const tr = el('tr');
      const nickCell = el('td');
      const nickBtn = el('button', 'profile-btn profile-btn--xs', p.nickname || '—');
      nickBtn.type = 'button';
      nickBtn.title = 'Выбрать игрока';
      nickBtn.addEventListener('click', () => {
        selectPlayerInForm(p);
        showToast(`Выбран игрок: ${p.nickname}`);
      });
      nickCell.appendChild(nickBtn);

      const roleCell = el('td', '', p.role || (p.lowerNick === 'mettaneko' ? 'Владелец' : 'Игрок'));
      const dcText = p.dcId ? (p.dcUsername ? `${p.dcUsername} (${p.dcId})` : p.dcId) : '—';
      const dcCell = el('td', '', dcText);
      const tgText = p.tgId ? (p.tgUsername ? `@${String(p.tgUsername).replace(/^@/, '')} (${p.tgId})` : p.tgId) : '—';
      const tgCell = el('td', '', tgText);
      const tfaCell = el('td', '', p.twoFactorEnabled ? 'Вкл' : 'Выкл');
      const regCell = el('td', '', p.createdAt ? new Date(p.createdAt).toLocaleDateString('ru-RU') : '—');

      const actionsCell = el('td');
      const actionsWrap = el('div', 'admin-db-actions');

      const reset2faBtn = el('button', 'profile-btn profile-btn--xs', 'Сброс 2FA');
      reset2faBtn.type = 'button';
      reset2faBtn.addEventListener('click', () => runPlayerAction(p.nickname, 'reset_2fa', '2FA сброшен'));

      const delBtn = el('button', 'profile-btn profile-btn--xs profile-btn--danger', 'Удалить');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => {
        if (!window.confirm(`Удалить аккаунт ${p.nickname}?`)) return;
        runPlayerAction(p.nickname, 'delete_account', 'Аккаунт удалён');
      });

      actionsWrap.append(reset2faBtn, delBtn);
      actionsCell.appendChild(actionsWrap);

      tr.append(nickCell, roleCell, dcCell, tgCell, tfaCell, regCell, actionsCell);
      frag.appendChild(tr);
    });
    dbTbody.replaceChildren(frag);
  }

  async function runPlayerAction(nickname, action, okMsg) {
    try {
      await apiRequest('/api/admin/player-action', {
        method: 'POST',
        body: JSON.stringify({ nickname, action })
      });
      showToast(`${okMsg} (${nickname})`);
      await loadDb(true);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  }

  async function loadDb(force = false) {
    const state = ctx.getState();
    if (state.demo || state.isPublicView) return;
    const roleLower = String(state.role || '').trim().toLowerCase();
    const isAdmin = Boolean(state.isAdmin) || roleLower === 'owner' || roleLower === 'admin' || roleLower === 'владелец' || String(state.nickname || '').toLowerCase() === 'mettaneko';
    if (!isAdmin) return;
    if (dbLoading || (dbLoadedOnce && !force)) return;

    dbLoading = true;
    try {
      const data = await apiRequest('/api/admin/db');
      rawDb = data;
      dbLoadedOnce = true;
      populateBadgeSelect(data?.badges);
      renderDbTable();
    } catch (err) {
      if (dbTbody) {
        const tr = el('tr');
        const td = el('td', '', `Ошибка загрузки: ${err.message}`);
        td.colSpan = 7;
        td.style.textAlign = 'center';
        td.style.color = 'var(--accent-red, #ff5555)';
        tr.appendChild(td);
        dbTbody.replaceChildren(tr);
      }
    } finally {
      dbLoading = false;
    }
  }

  populateBadgeSelect();

  dbSearchInput?.addEventListener('input', renderDbTable);
  dbRefreshBtn?.addEventListener('click', () => loadDb(true));

  dbDownloadBtn?.addEventListener('click', () => {
    if (!rawDb) {
      showToast('Сначала загрузите базу данных');
      return;
    }
    const blob = new Blob([JSON.stringify(rawDb, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuzora-db-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  dbEditJsonBtn?.addEventListener('click', () => {
    if (!dbJsonWrap || !dbJsonTextarea) return;
    dbJsonTextarea.value = JSON.stringify(rawDb || {}, null, 2);
    dbJsonWrap.hidden = false;
  });

  dbJsonCancelBtn?.addEventListener('click', () => {
    if (dbJsonWrap) dbJsonWrap.hidden = true;
  });

  dbJsonSaveBtn?.addEventListener('click', async () => {
    if (!dbJsonTextarea) return;
    try {
      const parsed = JSON.parse(dbJsonTextarea.value);
      await apiRequest('/api/admin/db', {
        method: 'POST',
        body: JSON.stringify(parsed)
      });
      if (dbJsonWrap) dbJsonWrap.hidden = true;
      showToast('База данных обновлена!');
      await loadDb(true);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  async function handleBadge(action) {
    const nickname = String(targetNickInput?.value || '').trim();
    const badgeId = String(badgeSelect?.value || '').trim();
    if (!nickname) {
      showToast('Укажите ник игрока');
      return;
    }
    if (!badgeId) {
      showToast('Выберите бейджик');
      return;
    }
    try {
      await apiRequest('/api/admin/badge', {
        method: 'POST',
        body: JSON.stringify({ nickname, action, badgeId })
      });
      showToast(action === 'give' ? `Бейджик выдан игроку ${nickname}` : `Бейджик забран у ${nickname}`);
      await loadDb(true);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  }

  giveBadgeBtn?.addEventListener('click', () => handleBadge('give'));
  takeBadgeBtn?.addEventListener('click', () => handleBadge('take'));

  async function handleBulkBadges(action, badgeIds, label) {
    const nickname = String(targetNickInput?.value || '').trim();
    if (!nickname) {
      showToast('Укажите ник игрока');
      return;
    }
    if (!Array.isArray(badgeIds) || !badgeIds.length) {
      showToast('Выберите хотя бы один бейдж');
      return;
    }
    try {
      await apiRequest('/api/admin/badge', {
        method: 'POST',
        body: JSON.stringify({ nickname, action, badgeIds })
      });
      showToast(action === 'give' ? `${label} выдан игроку ${nickname}` : `${label} забран у ${nickname}`);
      await loadDb(true);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  }

  giveSelectedBtn?.addEventListener('click', () => {
    const ids = [...(badgeCheckboxesEl?.querySelectorAll('input[type="checkbox"]:checked') || [])].map((cb) => cb.value);
    handleBulkBadges('give', ids, `Набор (${ids.length})`);
  });

  takeSelectedBtn?.addEventListener('click', () => {
    const ids = [...(badgeCheckboxesEl?.querySelectorAll('input[type="checkbox"]:checked') || [])].map((cb) => cb.value);
    handleBulkBadges('take', ids, `Набор (${ids.length})`);
  });

  giveBaseBtn?.addEventListener('click', () => {
    handleBulkBadges('give', ['star', 'frost', 'sun'], 'Базовый набор');
  });

  giveMtnBtn?.addEventListener('click', () => {
    const ids = mergedBadgesList.filter((b) => b.collection === 'mettaneko').map((b) => b.id);
    handleBulkBadges('give', ids, 'Коллекция mettaneko');
  });

  giveAllBtn?.addEventListener('click', () => {
    const ids = mergedBadgesList.map((b) => b.id);
    handleBulkBadges('give', ids, 'Вся коллекция');
  });

  setRoleBtn?.addEventListener('click', async () => {
    const nickname = String(targetNickInput?.value || '').trim();
    const role = String(roleSelect?.value || 'Игрок');
    const roleColor = String(roleColorInput?.value || '').trim();
    if (!nickname) {
      showToast('Укажите ник игрока');
      return;
    }
    try {
      await apiRequest('/api/admin/role', {
        method: 'POST',
        body: JSON.stringify({ nickname, role, roleColor })
      });
      showToast(`Роль «${role}» назначена игроку ${nickname}`);
      await loadDb(true);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  async function handleModerate(action) {
    const nickname = String(targetNickInput?.value || '').trim();
    const reason = String(modReasonInput?.value || '').trim();
    if (!nickname) {
      showToast('Укажите ник игрока');
      return;
    }
    try {
      await apiRequest('/api/admin/moderate', {
        method: 'POST',
        body: JSON.stringify({ nickname, action, reason })
      });
      showToast(`Команда ${action} выполнена для ${nickname}`);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  }

  kickBtn?.addEventListener('click', () => handleModerate('kick'));
  banBtn?.addEventListener('click', () => handleModerate('ban'));
  unbanBtn?.addEventListener('click', () => handleModerate('unban'));

  async function handleLinkId(provider, inputEl, label) {
    const nickname = String(targetNickInput?.value || '').trim();
    const id = String(inputEl?.value ?? '').trim();
    if (!nickname) {
      showToast('Укажите ник игрока');
      return;
    }
    try {
      await apiRequest('/api/admin/link-ids', {
        method: 'POST',
        body: JSON.stringify({ nickname, provider, id })
      });
      showToast(id ? `${label} обновлён для ${nickname}` : `${label} отвязан у ${nickname}`);
      await loadDb(true);
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  }

  setDiscordIdBtn?.addEventListener('click', () => handleLinkId('discord', discordIdInput, 'Discord ID'));
  setTelegramIdBtn?.addEventListener('click', () => handleLinkId('telegram', telegramIdInput, 'Telegram ID'));

  function renderAdmin() {
    loadDb(false);
  }

  return { renderAdmin, loadDb };
}
