// ============================================================
//  TMNT DIARY — ФОРМА ЗАПИСИ
// ============================================================
import { state, dom } from './state.js';
import { utils } from './utils.js';
import { DRAFT_KEY } from './config.js';
import { renderSelectedTags } from './tags.js';
import { startLiveClock, stopLiveClock } from './clock.js';

/**
 * Полный сброс формы новой записи.
 * Вызывается после сохранения, отмены редактирования и при старте приложения.
 */
export function resetForm() {
    // --- Текстовые поля ---
    if (dom.entryTitle)   dom.entryTitle.value = '';
    if (dom.entryContent) dom.entryContent.value = '';
    if (dom.entryTags)    dom.entryTags.value = '';

    // --- Дата/время: гарантируем валидные значения ---
    if (dom.entryDate) dom.entryDate.value = utils.getCurrentDate();
    if (dom.entryTime) dom.entryTime.value = utils.getCurrentTime();

    // --- Счётчик символов ---
    if (dom.charCount) dom.charCount.textContent = '0 символов';

    // --- Теги ---
    state.selectedTagsList = [];
    renderSelectedTags();
    if (dom.tagAutocompleteList) dom.tagAutocompleteList.classList.remove('active');

    // --- Медиа ---
    if (dom.mediaImage)     dom.mediaImage.value = '';
    if (dom.mediaImageUrls) dom.mediaImageUrls.value = '';
    if (dom.mediaVideo)     dom.mediaVideo.value = '';
    if (dom.mediaAudio)     dom.mediaAudio.value = '';
    if (dom.mediaGif)       dom.mediaGif.value = '';

    // --- Режим редактирования ---
    state.editingId = null;
    state.hasUnsavedChanges = false;

    if (dom.btnCancelEdit) dom.btnCancelEdit.style.display = 'none';
    if (dom.editIndicator) dom.editIndicator.classList.add('hidden');
    if (dom.btnSave) {
        dom.btnSave.textContent = '💾 Сохранить запись';
        dom.btnSave.disabled = false;
    }

    // --- Черновик ---
    try {
        utils.safeLocalStorage.removeItem(DRAFT_KEY);
    } catch (e) { /* ignore */ }

    // --- Часы ---
    stopLiveClock();
    startLiveClock();
}

/**
 * Заполняет форму данными существующей записи (для редактирования).
 * Используется из events.js в handleEditEntry — но можно централизовать здесь.
 */
export function fillFormFromEntry(entry) {
    if (!entry) return;

    state.editingId = entry.id;

    if (dom.entryTitle)   dom.entryTitle.value   = entry.title || '';
    if (dom.entryContent) dom.entryContent.value = entry.content || '';
    if (dom.entryDate)    dom.entryDate.value    = entry.date || utils.getCurrentDate();
    if (dom.entryTime)    dom.entryTime.value    = entry.time || utils.getCurrentTime();

    if (dom.charCount) dom.charCount.textContent = (entry.content || '').length + ' символов';

    // Теги
    state.selectedTagsList = Array.isArray(entry.tags) ? [...entry.tags] : [];
    renderSelectedTags();

    // Медиа
    const media = entry.media || {};
    if (dom.mediaVideo)     dom.mediaVideo.value     = (media.videos || []).join(', ');
    if (dom.mediaAudio)     dom.mediaAudio.value     = (media.audio  || []).join(', ');
    if (dom.mediaGif)       dom.mediaGif.value       = (media.gifs   || []).join(', ');
    if (dom.mediaImageUrls) dom.mediaImageUrls.value = '';
    if (dom.mediaImage)     dom.mediaImage.value     = '';

    // Режим редактирования
    if (dom.btnCancelEdit) dom.btnCancelEdit.style.display = 'inline-flex';
    if (dom.editIndicator) dom.editIndicator.classList.remove('hidden');
    if (dom.btnSave) dom.btnSave.textContent = '💾 Обновить запись';

    state.hasUnsavedChanges = false;

    stopLiveClock();
}