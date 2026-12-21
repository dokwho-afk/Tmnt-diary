import { state } from './state.js';
import { utils } from './utils.js';
import { cryptoLib } from './crypto.js';
import { db } from './db.js';

export const entries = {
    getAll: () => state.entries,
    get: (id) => state.entries.find(e => e.id === id) || null,
    getByDate: (date) => state.entries.filter(e => e.date === date),

    create: (data) => {
        const now = new Date().toISOString();
        return {
            id: utils.generateId(),
            title: data.title || 'Без названия',
            content: data.content || '',
            date: data.date || new Date().toISOString().slice(0, 10),
            time: data.time || utils.getCurrentTime(),
            tags: data.tags || [],
            media: data.media || { images: [], videos: [], audio: [], gifs: [] },
            createdAt: data.createdAt || now,
            updatedAt: now
        };
    },

    save: (entry) => {
        const idx = state.entries.findIndex(e => e.id === entry.id);
        if (idx >= 0) state.entries[idx] = entry;
        else state.entries.push(entry);
        return entry;
    },

    delete: (id) => { state.entries = state.entries.filter(e => e.id !== id); },

    sort: (entriesList, by) => {
        const copy = [...entriesList];
        switch (by) {
            case 'date-desc':
                return copy.sort((a, b) => (a.date + a.time) < (b.date + b.time) ? 1 : -1);
            case 'date-asc':
                return copy.sort((a, b) => (a.date + a.time) > (b.date + b.time) ? 1 : -1);
            case 'title':
                return copy.sort((a, b) => a.title.localeCompare(b.title));
            default:
                return copy;
        }
    },

    persist: async () => {
        if (!state.key) throw new Error('Ключ шифрования отсутствует.');
        const encrypted = await cryptoLib.encrypt({ entries: state.entries }, state.key);
        await db.put('salt', Array.from(state.salt));
        await db.put('entries', {
            iv: Array.from(encrypted.iv),
            data: Array.from(encrypted.data)
        });
    }
};