import { state, dom } from './state.js';
import { utils } from './utils.js';

let clockInterval = null;

export function startLiveClock() {
    stopLiveClock();
    clockInterval = setInterval(() => {
        if (!state.editingId && dom.pages.home && dom.pages.home.classList.contains('active')) {
            if (dom.entryTime) {
                dom.entryTime.value = utils.getCurrentTime();
            }
        }
    }, 1000);
}

export function stopLiveClock() {
    if (clockInterval) {
        clearInterval(clockInterval);
        clockInterval = null;
    }
}

export function checkInputActivity() {
    if (!state.editingId && dom.pages.home && dom.pages.home.classList.contains('active')) {
        const titleVal = dom.entryTitle ? dom.entryTitle.value.trim() : '';
        const contentVal = dom.entryContent ? dom.entryContent.value.trim() : '';
        if (titleVal || contentVal) {
            stopLiveClock();
        } else {
            if (!clockInterval) startLiveClock();
        }
    }
}