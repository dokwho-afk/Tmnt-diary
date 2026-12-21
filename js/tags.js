// ============================================================
//  TMNT DIARY — ТЕГИ
// ============================================================
import { state, dom } from './state.js';
import { utils } from './utils.js';
import { entries } from './entries.js';
import { renderEntryCard } from './render.js';
import { forceUpdateStorage } from './storage.js';

// ---------- Рендер страницы «Теги» ----------
export function renderTags() {
    if (!dom.tagsContainer || !dom.tagsEntries) return;

    const tagMap = {};
    state.entries.forEach(entry => {
        (entry.tags || []).forEach(tag => {
            const key = String(tag).toLowerCase().trim();
            if (!key) return;
            tagMap[key] = (tagMap[key] || 0) + 1;
        });
    });

    const tags = Object.keys(tagMap).sort().map(name => ({ name, count: tagMap[name] }));
    state.allTags = new Set(tags.map(t => t.name));

    if (tags.length === 0) {
        dom.tagsContainer.innerHTML = `<div class="empty-tags">
            <span style="font-size:32px;display:block;margin-bottom:8px;">🏷️</span>
            <p>У вас пока нет тегов.</p>
        </div>`;
        if (dom.tagBadge) dom.tagBadge.textContent = '0';
        dom.tagsEntries.innerHTML = `<div class="empty-state">
            <span class="big-icon">🏷️</span>
            <h3>Нет тегов</h3>
            <p>Создайте записи с тегами.</p>
        </div>`;
        return;
    }

    dom.tagsContainer.innerHTML = tags.map(tag =>
        `<div class="tag-item ${state.selectedTags.includes(tag.name) ? 'selected' : ''}">
            <input type="checkbox"
                   id="tag-${utils.escapeAttr(tag.name)}"
                   value="${utils.escapeAttr(tag.name)}"
                   ${state.selectedTags.includes(tag.name) ? 'checked' : ''}>
            <label for="tag-${utils.escapeAttr(tag.name)}">${utils.escapeHtml(tag.name)}</label>
            <span class="tag-count">${tag.count}</span>
        </div>`
    ).join('');

    if (dom.tagBadge) dom.tagBadge.textContent = tags.length;

    dom.tagsContainer.querySelectorAll('.tag-item input[type="checkbox"]').forEach(cb => {
        cb.removeEventListener('change', handleTagChange);
        cb.addEventListener('change', handleTagChange);
    });

    applyTagFilter();
}

function handleTagChange(e) {
    const tag = e.target.value;
    if (e.target.checked) {
        if (!state.selectedTags.includes(tag)) state.selectedTags.push(tag);
    } else {
        state.selectedTags = state.selectedTags.filter(t => t !== tag);
    }
    const item = e.target.closest('.tag-item');
    if (item) item.classList.toggle('selected', e.target.checked);
    applyTagFilter();
}

// ---------- Фильтрация записей по выбранным тегам ----------
export function applyTagFilter() {
    if (!dom.tagsEntries) return;

    if (state.selectedTags.length === 0) {
        dom.tagsEntries.innerHTML = `<div class="empty-state">
            <span class="big-icon">🏷️</span>
            <h3>Выберите теги</h3>
            <p>Отметьте теги выше, чтобы увидеть записи.</p>
        </div>`;
        return;
    }

    const filtered = state.entries.filter(entry => {
        const entryTags = (entry.tags || []).map(t => String(t).toLowerCase().trim());
        if (entryTags.length === 0) return false;
        return state.selectedTags.every(tag => entryTags.includes(tag.toLowerCase().trim()));
    });

    if (filtered.length === 0) {
        dom.tagsEntries.innerHTML = `<div class="empty-state">
            <span class="big-icon">🔍</span>
            <h3>Записей не найдено</h3>
            <p>Нет записей с тегами: <strong>${utils.escapeHtml(state.selectedTags.join(', '))}</strong></p>
        </div>`;
        return;
    }

    const sorted = entries.sort(filtered, 'date-desc');
    dom.tagsEntries.innerHTML = sorted.map(e => renderEntryCard(e, false)).join('');

    dom.tagsEntries.querySelectorAll('.entry-card').forEach(card => {
        card.classList.toggle('expanded', state.expandedAll);
    });
}

// ---------- Очистка выбранных тегов ----------
export function clearSelectedTags() {
    state.selectedTags = [];
    document.querySelectorAll('.tag-item input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
        const item = cb.closest('.tag-item');
        if (item) item.classList.remove('selected');
    });
    applyTagFilter();
}

// ---------- Счётчики в сайдбаре ----------
export function updateBadges() {
    if (dom.entryBadge) dom.entryBadge.textContent = state.entries.length;

    const tags = new Set();
    state.entries.forEach(e => (e.tags || []).forEach(t => {
        const key = String(t).toLowerCase().trim();
        if (key) tags.add(key);
    }));
    if (dom.tagBadge) dom.tagBadge.textContent = tags.size;
}

// ---------- Информация на странице «О дневнике» ----------
export function updateAboutInfo() {
    if (dom.aboutEntryCount) dom.aboutEntryCount.textContent = state.entries.length;

    const tags = new Set();
    state.entries.forEach(e => (e.tags || []).forEach(t => {
        const key = String(t).toLowerCase().trim();
        if (key) tags.add(key);
    }));
    if (dom.aboutTagCount) dom.aboutTagCount.textContent = tags.size;

    if ('storage' in navigator && 'estimate' in navigator.storage) {
        navigator.storage.estimate().then(estimate => {
            const used = estimate.usage || 0;
            const formatted = utils.formatBytes(used);
            if (dom.aboutStorageUsed) dom.aboutStorageUsed.textContent = formatted;
            if (dom.aboutDbSize) dom.aboutDbSize.textContent = formatted;
        }).catch(() => {});
    } else {
        if (dom.aboutStorageUsed) dom.aboutStorageUsed.textContent = 'н/д';
        if (dom.aboutDbSize) dom.aboutDbSize.textContent = 'н/д';
    }

    forceUpdateStorage();
}

// ---------- Чипы выбранных тегов в форме записи ----------
export function renderSelectedTags() {
    const container = dom.selectedTagsDisplay || document.getElementById('selected-tags-display');
    if (!container) return;

    if (state.selectedTagsList.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = state.selectedTagsList.map(tag => `
        <span class="selected-tag-chip" data-tag="${utils.escapeAttr(tag)}">
            #${utils.escapeHtml(tag)}
            <button class="selected-tag-remove" data-tag="${utils.escapeAttr(tag)}" title="Удалить тег">✕</button>
        </span>
    `).join('');

    container.querySelectorAll('.selected-tag-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const tag = btn.dataset.tag;
            state.selectedTagsList = state.selectedTagsList.filter(t => t !== tag);
            renderSelectedTags();
            state.hasUnsavedChanges = true;
        });
    });
}