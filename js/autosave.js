import { state, dom } from './state.js';
import { utils } from './utils.js';
import { DRAFT_KEY, DRAFT_TTL } from './config.js';
import { checkInputActivity } from './clock.js';

export function setupAutoSave() {
    const fields = [dom.entryTitle, dom.entryContent, dom.entryTags];
    let autoSaveTimeout;

    const saveDraft = () => {
        if (!dom.entryContent) return;
        const content = dom.entryContent.value.trim();
        const title = dom.entryTitle ? dom.entryTitle.value.trim() : '';
        const tags = dom.entryTags ? dom.entryTags.value.trim() : '';

        if (content || title || tags) {
            state.hasUnsavedChanges = true;
            try {
                utils.safeLocalStorage.setItem(DRAFT_KEY, JSON.stringify({
                    title, content, tags,
                    date: dom.entryDate ? dom.entryDate.value : '',
                    time: dom.entryTime ? dom.entryTime.value : '',
                    timestamp: Date.now()
                }));
            } catch (e) {}
        } else {
            state.hasUnsavedChanges = false;
            try { utils.safeLocalStorage.removeItem(DRAFT_KEY); } catch (e) {}
        }
    };

    const handleChange = () => {
        clearTimeout(autoSaveTimeout);
        autoSaveTimeout = setTimeout(saveDraft, 1000);
        checkInputActivity();
    };

    fields.forEach(field => {
        if (field) field.addEventListener('input', handleChange);
    });

    // Восстановление черновика
    try {
        const draft = utils.safeLocalStorage.getItem(DRAFT_KEY);
        if (draft) {
            const data = JSON.parse(draft);
            if (Date.now() - data.timestamp < DRAFT_TTL) {
                if (dom.entryTitle && !dom.entryTitle.value) dom.entryTitle.value = data.title || '';
                if (dom.entryContent && !dom.entryContent.value) dom.entryContent.value = data.content || '';
                if (dom.entryTags) dom.entryTags.value = data.tags || '';
                // Всегда гарантируем валидную дату
                if (dom.entryDate) {
                    dom.entryDate.value = data.date || utils.getCurrentDate();
                }
                if (dom.entryTime && !dom.entryTime.value) {
                    dom.entryTime.value = data.time || utils.getCurrentTime();
                }
                if (data.content || data.title) {
                    if (dom.entryContent) dom.entryContent.dispatchEvent(new Event('input'));
                }
            } else {
                utils.safeLocalStorage.removeItem(DRAFT_KEY);
            }
        }
    } catch (e) {}
}