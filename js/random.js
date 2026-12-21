import { state, dom } from './state.js';
import { entries } from './entries.js';
import { renderEntryCard, renderAllEntries } from './render.js';
import { switchPageInternal } from './navigation.js';
import { ENTRIES_PER_PAGE } from './config.js';

export function showRandomEntry() {
    if (state.entries.length === 0) {
        if (dom.allEntries) {
            dom.allEntries.innerHTML = `<div class="empty-state">
                <span class="big-icon">🎲</span>
                <h3>Нет записей</h3>
                <p>Сначала создайте хотя бы одну запись.</p>
            </div>`;
        }
        return;
    }

    const randomIndex = Math.floor(Math.random() * state.entries.length);
    const entry = state.entries[randomIndex];

    state.randomEntryId = entry.id;
    state.isRandomMode = true;

    switchPageInternal('entries');

    // ВАЖНО: подсветка — ПОСЛЕ switchPageInternal,
    // иначе switchPageInternal снимет active с кнопки «Случайная»
    highlightRandomButton(true);

    if (dom.searchInput) dom.searchInput.value = '';
    if (dom.sortSelect) dom.sortSelect.value = 'date-desc';
    if (dom.filterControls) dom.filterControls.style.display = 'none';

    renderRandomOnly(entry);
}

function renderRandomOnly(entry) {
    if (!dom.allEntries) return;

    dom.allEntries.innerHTML = renderEntryCard(entry);
    const card = dom.allEntries.querySelector('.entry-card');
    if (card) {
        card.classList.add('random-highlight', 'expanded');
    }

    if (dom.paginationContainer) dom.paginationContainer.style.display = 'none';
    if (dom.entriesContainer) dom.entriesContainer.classList.add('random-mode');

    if (dom.allEntries) {
        dom.allEntries.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

export function applyRandomMode(entry) {
    if (!entry) return;
    state.isRandomMode = true;
    state.randomEntryId = entry.id;

    highlightRandomButton(true);
    if (dom.entriesContainer) dom.entriesContainer.classList.add('random-mode');
    if (dom.filterControls) dom.filterControls.style.display = 'none';

    if (dom.allEntries) {
        const card = dom.allEntries.querySelector(`.entry-card[data-id="${entry.id}"]`);
        if (card) {
            dom.allEntries.querySelectorAll('.entry-card').forEach(c => {
                c.classList.remove('random-highlight', 'expanded');
                if (c !== card) c.style.display = 'none';
            });
            card.classList.add('random-highlight', 'expanded');
            card.style.display = '';
            dom.allEntries.prepend(card);
        } else {
            renderRandomOnly(entry);
        }
    }

    if (dom.paginationContainer) dom.paginationContainer.style.display = 'none';
}

export function exitRandomMode() {
    state.isRandomMode = false;
    state.randomEntryId = null;
    state.isSearchingForRandom = false;

    highlightRandomButton(false);

    if (dom.entriesContainer) dom.entriesContainer.classList.remove('random-mode');
    if (dom.filterControls) dom.filterControls.style.display = 'flex';
    if (dom.searchInput) dom.searchInput.value = '';
    if (dom.sortSelect) dom.sortSelect.value = 'date-desc';

    state.currentPage = 1;
    renderAllEntries();

    if (dom.paginationContainer) {
        const totalItems = state.filteredEntries.length;
        dom.paginationContainer.style.display = totalItems > ENTRIES_PER_PAGE ? 'flex' : 'none';
    }
}

export function highlightRandomButton(active) {
    if (!dom.btnRandom) return;

    if (active) {
        // Снимаем active со всех кнопок, включая «Все записи»
        dom.navBtns.forEach(b => b.classList.remove('active'));
        dom.btnRandom.classList.add('active');
    } else {
        dom.btnRandom.classList.remove('active');
        // Возвращаем active на текущую страницу
        dom.navBtns.forEach(b => {
            const page = b.dataset.page;
            if (page && dom.pages[page] && dom.pages[page].classList.contains('active')) {
                b.classList.add('active');
            }
        });
    }
}