import { state, dom } from './state.js';
import { ENTRIES_PER_PAGE, EXPAND_KEY } from './config.js';
import { utils } from './utils.js';
import { renderAllEntries } from './render.js';

export function updatePagination(totalItems) {
    if (!dom.pageInfo || !dom.pagePrev || !dom.pageNext) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / ENTRIES_PER_PAGE));

    if (totalItems <= ENTRIES_PER_PAGE || state.isRandomMode) {
        dom.paginationContainer.style.display = 'none';
        return;
    }

    dom.paginationContainer.style.display = 'flex';
    dom.pageInfo.textContent = `Страница ${state.currentPage} из ${totalPages}`;
    dom.pagePrev.disabled = state.currentPage <= 1;
    dom.pageNext.disabled = state.currentPage >= totalPages;
}

export function goToPage(delta) {
    const totalItems = state.filteredEntries.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / ENTRIES_PER_PAGE));
    const newPage = state.currentPage + delta;

    if (newPage >= 1 && newPage <= totalPages) {
        state.currentPage = newPage;
        renderAllEntries();
        if (dom.allEntries) {
            dom.allEntries.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }
}

export function applyExpandState() {
    document.querySelectorAll('.entry-card').forEach(card => {
        if (state.isRandomMode && card.classList.contains('random-highlight')) {
            card.classList.add('expanded');
            return;
        }
        card.classList.toggle('expanded', state.expandedAll);
    });
    if (dom.expandAllBtn) {
        dom.expandAllBtn.textContent = state.expandedAll ? '📕 Свернуть все' : '📖 Развернуть все';
        dom.expandAllBtn.classList.toggle('collapsed', !state.expandedAll);
    }
}

export function toggleExpandAll() {
    state.expandedAll = !state.expandedAll;
    try { utils.safeLocalStorage.setItem(EXPAND_KEY, JSON.stringify(state.expandedAll)); } catch (e) {}
    applyExpandState();
}

export function loadExpandState() {
    try {
        const saved = utils.safeLocalStorage.getItem(EXPAND_KEY);
        if (saved !== null) state.expandedAll = JSON.parse(saved);
    } catch (e) {}
    applyExpandState();
}