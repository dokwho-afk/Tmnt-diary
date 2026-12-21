// ============================================================
//  TMNT DIARY — ТОЧКА ВХОДА
// ============================================================
import { state, dom } from './state.js';
import { db } from './db.js';
import { cryptoLib } from './crypto.js';
import { entries } from './entries.js';
import { utils } from './utils.js';
import { setupEvents } from './events.js';
import { resetForm } from './form.js';
import { renderAllEntries } from './render.js';
import { renderTags, updateBadges, updateAboutInfo } from './tags.js';
import { renderCalendar } from './calendar.js';
import { forceUpdateStorage } from './storage.js';
import { loadExpandState } from './pagination.js';
import { startLiveClock } from './clock.js';
import {
    MAX_LOGIN_ATTEMPTS,
    LOGIN_COOLDOWN,
    PBKDF2_ITERATIONS_NEW,
    PBKDF2_ITERATIONS_LEGACY
} from './config.js';

// ============================================================
//  Реестр DOM-элементов
// ============================================================
function collectDom() {
    dom.passwordOverlay   = document.getElementById('password-overlay');
    dom.pwPrompt          = document.getElementById('pw-prompt');
    dom.pwInput           = document.getElementById('pw-input');
    dom.pwSubmit          = document.getElementById('pw-submit');
    dom.pwError           = document.getElementById('pw-error');
    dom.pwHint            = document.getElementById('pw-hint');

    dom.app               = document.getElementById('app');
    dom.sidebar           = document.getElementById('sidebar');
    dom.main              = document.getElementById('main');

    dom.navBtns           = Array.from(document.querySelectorAll('.nav-btn'));
    dom.btnRandom         = document.querySelector('.nav-btn[data-page="random"]');
    dom.entryBadge        = document.getElementById('entry-count-badge');
    dom.tagBadge          = document.getElementById('tag-count-badge');

    dom.pages = {
        home:     document.getElementById('page-home'),
        entries:  document.getElementById('page-entries'),
        tags:     document.getElementById('page-tags'),
        calendar: document.getElementById('page-calendar'),
        about:    document.getElementById('page-about'),
        export:   document.getElementById('page-export'),
        password: document.getElementById('page-password')
    };

    dom.entryTitle        = document.getElementById('entry-title');
    dom.entryDate         = document.getElementById('entry-date');
    dom.entryTime         = document.getElementById('entry-time');
    dom.entryContent      = document.getElementById('entry-content');
    dom.entryTags         = document.getElementById('entry-tags');
    dom.charCount         = document.getElementById('entry-char-count');
    dom.selectedTagsDisplay = document.getElementById('selected-tags-display');
    dom.tagAutocompleteList = document.getElementById('tag-autocomplete-list');
    dom.btnSetCurrentDatetime = document.getElementById('btn-set-current-datetime');

    dom.bbBtns            = Array.from(document.querySelectorAll('.bb-btn'));
    dom.emojiToggle       = document.getElementById('emoji-toggle-btn');
    dom.emojiPanel        = document.getElementById('emoji-panel');

    dom.mediaToggle       = document.getElementById('media-toggle-btn');
    dom.mediaArrow        = document.getElementById('media-arrow');
    dom.mediaSection      = document.getElementById('media-section');
    dom.mediaImage        = document.getElementById('media-image');
    dom.mediaImageUrls    = document.getElementById('media-image-urls');
    dom.mediaVideo        = document.getElementById('media-video');
    dom.mediaAudio        = document.getElementById('media-audio');
    dom.mediaGif          = document.getElementById('media-gif');

    dom.btnSave           = document.getElementById('btn-save');
    dom.btnCancelEdit     = document.getElementById('btn-cancel-edit');
    dom.editIndicator     = document.getElementById('edit-id-indicator');

    dom.allEntries        = document.getElementById('all-entries-list');
    dom.entriesContainer  = document.getElementById('entries-list-container');
    dom.searchInput       = document.getElementById('search-entries');
    dom.sortSelect        = document.getElementById('sort-select');
    dom.expandAllBtn      = document.getElementById('expand-all-btn');
    dom.filterControls    = document.querySelector('.filter-controls');
    dom.paginationContainer = document.getElementById('pagination-container');
    dom.pagePrev          = document.getElementById('page-prev');
    dom.pageNext          = document.getElementById('page-next');
    dom.pageInfo          = document.getElementById('page-info');

    dom.tagsContainer     = document.getElementById('tags-container');
    dom.tagsEntries       = document.getElementById('tags-entries-list');
    dom.clearTagsBtn      = document.getElementById('clear-tags-btn');

    dom.calendarGrid      = document.getElementById('calendar-grid');
    dom.calendarMonthYear = document.getElementById('calendar-month-year');
    dom.calendarPrev      = document.getElementById('calendar-prev');
    dom.calendarNext      = document.getElementById('calendar-next');
    dom.calendarEntries   = document.getElementById('calendar-entries-list');

    dom.btnExport         = document.getElementById('btn-export');
    dom.importFile        = document.getElementById('import-file');
    dom.importFileName    = document.getElementById('import-file-name');
    dom.importStatus      = document.getElementById('import-status');
    dom.importProgress    = document.getElementById('import-progress');
    dom.importProgressFill = document.getElementById('import-progress-fill');
    dom.importProgressText = document.getElementById('import-progress-text');
    dom.btnImport         = document.getElementById('btn-import');
    dom.btnImportClear    = document.getElementById('btn-import-clear');

    dom.pwOld             = document.getElementById('pw-old');
    dom.pwNew             = document.getElementById('pw-new');
    dom.pwNewConfirm      = document.getElementById('pw-new-confirm');
    dom.btnChangePw       = document.getElementById('btn-change-pw');
    dom.pwChangeStatus    = document.getElementById('pw-change-status');

    dom.aboutEntryCount   = document.getElementById('about-entry-count');
    dom.aboutTagCount     = document.getElementById('about-tag-count');
    dom.aboutStorageUsed  = document.getElementById('about-storage-used');
    dom.aboutDbSize       = document.getElementById('about-db-size');

    dom.storageText       = document.getElementById('storage-text');
    dom.storageFill       = document.getElementById('storage-fill');
    dom.storageUsed       = document.getElementById('storage-used');
    dom.storageTotal      = document.getElementById('storage-total');

    dom.toast             = document.getElementById('toast');
}

// ============================================================
//  Блокировка входа (rate-limit)
// ============================================================
function getLockRemainingMs() {
    if (!state.isLocked) return 0;
    const elapsed = Date.now() - state.lastLoginAttempt;
    return Math.max(0, LOGIN_COOLDOWN - elapsed);
}

function registerFailedAttempt() {
    state.loginAttempts = (state.loginAttempts || 0) + 1;
    state.lastLoginAttempt = Date.now();
    if (state.loginAttempts >= MAX_LOGIN_ATTEMPTS) {
        state.isLocked = true;
    }
}

function resetLoginAttempts() {
    state.loginAttempts = 0;
    state.lastLoginAttempt = 0;
    state.isLocked = false;
}

function updateLockUi() {
    if (!dom.pwSubmit) return;
    const remaining = getLockRemainingMs();
    if (remaining > 0) {
        const sec = Math.ceil(remaining / 1000);
        dom.pwSubmit.disabled = true;
        dom.pwSubmit.textContent = `⏳ Подождите ${sec} с...`;
        if (dom.pwError) {
            dom.pwError.textContent = `Слишком много попыток. Повторите через ${sec} с.`;
        }
    } else if (state.isLocked) {
        state.isLocked = false;
        state.loginAttempts = 0;
        dom.pwSubmit.disabled = false;
        dom.pwSubmit.textContent = '🔓 Открыть дневник';
        if (dom.pwError) dom.pwError.textContent = '';
    } else {
        dom.pwSubmit.disabled = false;
        dom.pwSubmit.textContent = '🔓 Открыть дневник';
    }
}

// ============================================================
//  Расшифровка данных
//  Возвращает { entries, key, fresh }
// ============================================================
async function tryDecryptEntries(password, salt) {
    const stored = await db.get('entries');

    if (!stored || !stored.iv || !stored.data) {
        const key = await cryptoLib.deriveKey(password, salt, PBKDF2_ITERATIONS_NEW);
        return { entries: [], key, fresh: true };
    }

    const iv = new Uint8Array(stored.iv);
    const data = new Uint8Array(stored.data);

    try {
        const key = await cryptoLib.deriveKey(password, salt, PBKDF2_ITERATIONS_NEW);
        const decrypted = await cryptoLib.decrypt({ iv, data }, key);
        return { entries: decrypted.entries || [], key, fresh: false };
    } catch (eNew) {
        const legacyKey = await cryptoLib.deriveKey(password, salt, PBKDF2_ITERATIONS_LEGACY);
        const decrypted = await cryptoLib.decrypt({ iv, data }, legacyKey);
        return { entries: decrypted.entries || [], key: legacyKey, fresh: false };
    }
}

// ============================================================
//  Разблокировка приложения
// ============================================================
async function unlockApp(password, salt, key) {
    state.password = password;
    state.salt = salt;
    state.key = key;

    if (dom.passwordOverlay) dom.passwordOverlay.style.display = 'none';
    if (dom.app) dom.app.style.display = 'flex';

    setupEvents();
    loadExpandState();

    resetForm();
    renderAllEntries();
    renderTags();
    renderCalendar();
    updateBadges();
    updateAboutInfo();
    forceUpdateStorage();

    startLiveClock();

    utils.showToast('🐢 Добро пожаловать в TMNT Diary!', 'success');
}

// ============================================================
//  Обработка отправки пароля
// ============================================================
async function handlePasswordSubmit() {
    const password = dom.pwInput ? dom.pwInput.value : '';
    if (!password) {
        if (dom.pwError) dom.pwError.textContent = '⚠️ Введите пароль.';
        return;
    }

    const remaining = getLockRemainingMs();
    if (remaining > 0) {
        const sec = Math.ceil(remaining / 1000);
        if (dom.pwError) dom.pwError.textContent = `⏳ Подождите ${sec} с.`;
        return;
    }

    if (dom.pwSubmit) dom.pwSubmit.disabled = true;
    if (dom.pwError) dom.pwError.textContent = '';
    if (dom.pwPrompt) dom.pwPrompt.textContent = '⏳ Проверка пароля...';

    try {
        let saltArr = await db.get('salt');
        let salt;
        let isNewUser = false;

        if (!saltArr) {
            salt = cryptoLib.generateSalt();
            await db.put('salt', Array.from(salt));
            isNewUser = true;
        } else {
            salt = new Uint8Array(saltArr);
        }

        let result;
        try {
            result = await tryDecryptEntries(password, salt);
        } catch (e) {
            registerFailedAttempt();
            if (dom.pwError) {
                dom.pwError.textContent = `❌ Неверный пароль. Попытка ${state.loginAttempts} из ${MAX_LOGIN_ATTEMPTS}.`;
            }
            if (dom.pwPrompt) dom.pwPrompt.textContent = '🔐 Введите пароль для доступа.';
            updateLockUi();
            return;
        }

        // Успех
        resetLoginAttempts();
        state.entries = result.entries;
        state.key = result.key;
        state.salt = salt;   // ← теперь соль доступна для entries.persist()

        if (isNewUser || result.fresh) {
            await entries.persist();
        }

        await unlockApp(password, salt, result.key);

    } catch (e) {
        console.error('Login error:', e);
        if (dom.pwError) dom.pwError.textContent = '❌ Ошибка: ' + (e.message || 'не удалось войти');
        if (dom.pwPrompt) dom.pwPrompt.textContent = '🔐 Введите пароль для доступа.';
    } finally {
        updateLockUi();
    }
}

// ============================================================
//  Инициализация
// ============================================================
async function init() {
    collectDom();

    try {
        await db.open();
        state.db = db._instance;
    } catch (e) {
        console.error('DB open failed:', e);
        if (dom.pwError) dom.pwError.textContent = '❌ Не удалось открыть базу данных.';
        return;
    }

    try {
        const salt = await db.get('salt');
        if (!salt) {
            if (dom.pwHint) {
                dom.pwHint.textContent = '🆕 Первый запуск: пароль, который вы введёте, будет использоваться для шифрования. Запомните его!';
            }
        }
    } catch (e) {}

    if (dom.pwSubmit) {
        dom.pwSubmit.addEventListener('click', handlePasswordSubmit);
    }
    if (dom.pwInput) {
        dom.pwInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handlePasswordSubmit();
            }
        });
        setTimeout(() => dom.pwInput.focus(), 100);
    }

    setInterval(updateLockUi, 1000);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}