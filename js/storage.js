import { dom } from './state.js';
import { utils } from './utils.js';

let storageUpdatePending = false;

export async function updateStorageInfo() {
    try {
        if ('storage' in navigator && 'estimate' in navigator.storage) {
            const estimate = await navigator.storage.estimate();
            const used = estimate.usage || 0;
            const total = estimate.quota || 0;
            const percent = total > 0 ? (used / total) * 100 : 0;

            if (dom.storageText) dom.storageText.textContent = utils.formatBytes(used);
            if (dom.storageFill) dom.storageFill.style.width = Math.min(percent, 100) + '%';
            if (dom.storageUsed) dom.storageUsed.textContent = utils.formatBytes(used);
            if (dom.storageTotal) dom.storageTotal.textContent = utils.formatBytes(total);

            if (dom.storageFill) {
                dom.storageFill.style.background = percent > 80 ? '#ff5252' : percent > 60 ? '#ffab00' : 'var(--green-tmnt)';
            }
            if (dom.aboutStorageUsed) dom.aboutStorageUsed.textContent = utils.formatBytes(used);
            if (dom.aboutDbSize) dom.aboutDbSize.textContent = utils.formatBytes(used);
        } else {
            if (dom.storageText) dom.storageText.textContent = 'н/д';
            if (dom.storageUsed) dom.storageUsed.textContent = 'н/д';
            if (dom.storageTotal) dom.storageTotal.textContent = 'н/д';
        }
    } catch (e) {
        if (dom.storageText) dom.storageText.textContent = 'н/д';
    }
    storageUpdatePending = false;
}

export function forceUpdateStorage() {
    if (storageUpdatePending) return;
    storageUpdatePending = true;
    updateStorageInfo();
    setTimeout(updateStorageInfo, 500);
    setTimeout(updateStorageInfo, 1500);
}