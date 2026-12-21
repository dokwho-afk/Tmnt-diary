import { state, dom } from './state.js';
import { utils } from './utils.js';
import { EXPAND_KEY } from './config.js';

export const mediaStore = new Map();

export function mediaKey(entryId, type, index) {
    return entryId + '::' + type + '::' + index;
}

export function viewMedia(url, type) {
    if (type === 'video') {
        const safeUrl = utils.safeUrl(url);
        if (safeUrl === '#') return;
        window.open(safeUrl, '_blank');
        return;
    }

    // Закрываем все предыдущие модалки
    state.mediaViewerElements.forEach(el => {
        if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    state.mediaViewerElements = [];

    const modal = document.createElement('div');
    modal.style.cssText = `position: fixed; inset: 0; background: rgba(0,0,0,0.92); display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 20px; animation: fadeIn 0.3s ease;`;

    const content = document.createElement('div');
    content.style.cssText = `max-width: 90vw; max-height: 90vh; position: relative; background: var(--bg-panel); border-radius: 12px; padding: 20px; border: 2px solid var(--border-comic); box-shadow: 0 0 60px rgba(0,0,0,0.8);`;

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText = `position: absolute; top: -14px; right: -14px; width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--border-comic); background: var(--bg-dark); color: var(--text-light); font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.2s; z-index: 1;`;

    closeBtn.onmouseover = () => {
        closeBtn.style.background = 'var(--danger)';
        closeBtn.style.transform = 'scale(1.1)';
    };
    closeBtn.onmouseout = () => {
        closeBtn.style.background = 'var(--bg-dark)';
        closeBtn.style.transform = 'scale(1)';
    };

    const styleElement = document.createElement('style');
    styleElement.textContent = `@keyframes fadeIn { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } } @keyframes pulse { 0%,100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.1); opacity: 0.7; } }`;

    // ВАЖНО: объявляем escHandler ДО closeModal, чтобы closeModal мог его удалить
    let escHandler = null;

    const closeModal = () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal);
        if (styleElement.parentNode) styleElement.parentNode.removeChild(styleElement);
        state.mediaViewerElements = state.mediaViewerElements.filter(el => el !== modal && el !== styleElement);
        if (escHandler) document.removeEventListener('keydown', escHandler);
    };

    closeBtn.onclick = closeModal;

    const isAudio = type === 'audio';
    const isImage = type === 'image' || type === 'gif';
    const el = document.createElement(isImage ? 'img' : 'audio');

    let finalUrl = url;
    if (!url.startsWith('data:')) {
        finalUrl = utils.safeUrl(url);
        if (finalUrl === '#') {
            closeModal();
            return;
        }
    }

    el.src = finalUrl;

    if (isImage) {
        el.style.cssText = `max-width: 100%; max-height: 80vh; border-radius: 8px; display: block;`;
        content.appendChild(el);
    } else if (isAudio) {
        el.controls = true;
        el.autoplay = true;
        el.style.cssText = `width: 500px; max-width: 100%; display: block;`;
        el.load();

        const wrapper = document.createElement('div');
        wrapper.style.cssText = `display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 20px 0;`;

        const icon = document.createElement('div');
        icon.textContent = '🎵';
        icon.style.cssText = `font-size: 64px; animation: pulse 2s infinite;`;
        wrapper.appendChild(icon);
        wrapper.appendChild(el);

        const label = document.createElement('div');
        label.textContent = '🔊 Аудиофайл';
        label.style.cssText = 'color: var(--text-muted); font-size: 14px; margin-top: 5px;';
        wrapper.appendChild(label);

        content.appendChild(wrapper);
    }

    content.appendChild(closeBtn);
    modal.appendChild(content);
    document.body.appendChild(modal);
    document.head.appendChild(styleElement);
    state.mediaViewerElements.push(modal, styleElement);

    modal.onclick = (e) => {
        if (e.target === modal) closeModal();
    };

    escHandler = (e) => {
        if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', escHandler);
}

export function toggleEntry(card) {
    if (!card) return;
    if (state.isRandomMode && card.classList.contains('random-highlight')) return;

    card.classList.toggle('expanded');

    const cards = document.querySelectorAll('.entry-card');
    const expanded = document.querySelectorAll('.entry-card.expanded');
    state.expandedAll = expanded.length === cards.length && cards.length > 0;

    try { utils.safeLocalStorage.setItem(EXPAND_KEY, JSON.stringify(state.expandedAll)); } catch (err) {}

    if (dom.expandAllBtn) {
        dom.expandAllBtn.textContent = state.expandedAll ? '📕 Свернуть все' : '📖 Развернуть все';
        dom.expandAllBtn.classList.toggle('collapsed', !state.expandedAll);
    }
}