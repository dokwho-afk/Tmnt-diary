import { state, dom } from './state.js';
import { renderAllEntries } from './render.js';
import { renderTags } from './tags.js';
import { renderCalendar } from './calendar.js';
import { forceUpdateStorage } from './storage.js';
import { updateAboutInfo } from './tags.js';
import { exitRandomMode } from './random.js';

export function switchPageInternal(pageId) {
    dom.navBtns.forEach(b => b.classList.remove('active'));
    Object.values(dom.pages).forEach(p => { if (p) p.classList.remove('active'); });
    if (dom.pages[pageId]) dom.pages[pageId].classList.add('active');
    const btn = document.querySelector(`.nav-btn[data-page="${pageId}"]`);
    if (btn) btn.classList.add('active');
    if (!state.isRandomMode && dom.btnRandom) dom.btnRandom.classList.remove('active');
}

export function switchPage(pageId) {
    // Если мы в random-режиме — выходим из него перед сменой страницы
    if (state.isRandomMode) {
        exitRandomMode();
    }

    switchPageInternal(pageId);

    if (pageId === 'entries') {
        state.currentPage = 1;
        renderAllEntries();
    }
    if (pageId === 'home') forceUpdateStorage();
    if (pageId === 'tags') renderTags();
    if (pageId === 'calendar') {
        state.calendarDate = new Date();
        state.selectedDate = null;
        renderCalendar();
        forceUpdateStorage();
    }
    if (pageId === 'about') {
        updateAboutInfo();
        forceUpdateStorage();
    }
    if (pageId !== 'entries' && dom.searchInput) dom.searchInput.value = '';
}