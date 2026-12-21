import { state, dom } from './state.js';
import { utils } from './utils.js';
import { bbcode } from './bbcode.js';
import { entries } from './entries.js';
import { mediaStore, mediaKey } from './media-viewer.js';
import { applyExpandState, updatePagination } from './pagination.js';
import { applyRandomMode, exitRandomMode } from './random.js';
import { updateBadges } from './tags.js';
import { ENTRIES_PER_PAGE } from './config.js';

export function renderEntryCard(entry, showTags = true) {
    const mediaHtml = [];
    const types = {
        images: { label: 'img', type: 'image' },
        videos: { label: '🎬 видео', type: 'video' },
        audio: { label: '🎵 аудио', type: 'audio' },
        
    };

    Object.entries(types).forEach(([key, info]) => {
        if (entry.media[key]?.length) {
            entry.media[key].forEach((url, index) => {
                const isImage = key === 'images' || key === 'gifs';
                const mKey = mediaKey(entry.id, key, index);
                mediaStore.set(mKey, url);

                if (key === 'videos') {
                    const safeUrl = utils.safeUrl(url);
                    mediaHtml.push(`<div class="media-item"> <a href="${utils.escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer" class="media-link-video"> ${info.label} #${index + 1} 🔗 </a> <button class="delete-media-btn" data-id="${entry.id}" data-type="${key}" data-index="${index}">✕</button> </div>`);
                } else if (isImage) {
                    mediaHtml.push(`<div class="media-item"> <img src="${utils.escapeAttr(url)}" alt="img" loading="lazy" class="entry-media-clickable" data-media-key="${mKey}" data-media-type="${info.type}"> <button class="delete-media-btn" data-id="${entry.id}" data-type="${key}" data-index="${index}">✕</button> </div>`);
                } else {
                    mediaHtml.push(`<div class="media-item"> <span class="media-link entry-media-clickable" data-media-key="${mKey}" data-media-type="${info.type}">${info.label} #${index + 1}</span> <button class="delete-media-btn" data-id="${entry.id}" data-type="${key}" data-index="${index}">✕</button> </div>`);
                }
            });
        }
    });

    const tagsHtml = showTags && entry.tags?.length ?
        entry.tags.map(t => `<span class="tag">#${utils.escapeHtml(t)}</span>`).join('') : '';

    const parsedContent = bbcode.parse(entry.content || '');
    const formattedDate = utils.formatDate(entry.date);

    return `<div class="entry-card" data-id="${entry.id}"> 
        <div class="entry-header"> 
            <span class="entry-title">${utils.escapeHtml(entry.title)}</span> 
            <div class="entry-meta"> 
                <span>📅 ${formattedDate} ⏰ ${entry.time}</span> 
                ${tagsHtml} 
            </div> 
        </div> 
        <div class="entry-body-wrapper"> 
            <div class="entry-body">${parsedContent}</div> 
            ${mediaHtml.length ? `<div class="entry-media-preview">${mediaHtml.join('')}</div>` : ''} 
        </div> 
        <div class="entry-actions"> 
            <button class="btn-secondary btn-sm btn-edit-entry" data-id="${entry.id}">✏️ Редактировать</button> 
            <button class="btn-danger btn-sm btn-delete-entry" data-id="${entry.id}">🗑 Удалить</button> 
            <button class="btn-secondary btn-sm btn-edit-datetime" data-id="${entry.id}">🕒 Изменить дату/время</button> 
        </div> 
    </div>`;
}

export function renderAllEntries() {
    if (!dom.allEntries) return;
    const sortBy = dom.sortSelect ? dom.sortSelect.value : 'date-desc';
    const search = dom.searchInput ? dom.searchInput.value.trim().toLowerCase() : '';

        let filtered = state.entries;
    if (search) {
        filtered = filtered.filter(e =>
            (e.title || '').toLowerCase().includes(search) ||
            (e.content || '').toLowerCase().includes(search) ||
            (Array.isArray(e.tags) ? e.tags : []).some(t => t.toLowerCase().includes(search))
        );
    }

    const sorted = entries.sort(filtered, sortBy);
    state.filteredEntries = sorted;

    const totalPages = Math.max(1, Math.ceil(sorted.length / ENTRIES_PER_PAGE));
    if (state.currentPage > totalPages) state.currentPage = totalPages;

    const startIndex = (state.currentPage - 1) * ENTRIES_PER_PAGE;
    const endIndex = Math.min(startIndex + ENTRIES_PER_PAGE, sorted.length);
    const pageEntries = sorted.slice(startIndex, endIndex);

    if (sorted.length === 0) {
        dom.allEntries.innerHTML = `<div class="empty-state"> <span class="big-icon">🔍</span> <h3>Ничего не найдено</h3> <p>${state.entries.length === 0 ? 'У вас пока нет записей.' : 'Попробуйте изменить поиск.'}</p> </div>`;
        updatePagination(0);
        return;
    }

    dom.allEntries.innerHTML = pageEntries.map(entry => renderEntryCard(entry)).join('');

    if (state.isRandomMode && state.randomEntryId) {
        const entry = entries.get(state.randomEntryId);
        if (entry) applyRandomMode(entry);
        else exitRandomMode();
             applyExpandState();
    } else {
        applyExpandState();
    }

    updateBadges();
    updatePagination(sorted.length);
}