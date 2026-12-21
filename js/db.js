import { DB_NAME, STORE_NAME, DB_VERSION } from './config.js';

export const db = {
    _instance: null,

    open: () => {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = (e) => {
                const d = e.target.result;
                if (!d.objectStoreNames.contains(STORE_NAME)) {
                    d.createObjectStore(STORE_NAME, { keyPath: 'key' });
                }
            };
            req.onsuccess = () => { db._instance = req.result; resolve(req.result); };
            req.onerror = () => reject(req.error);
        });
    },

    get: (key) => {
        return new Promise((resolve, reject) => {
            if (!db._instance) return reject('DB not open');
            const tx = db._instance.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get(key);
            req.onsuccess = () => resolve(req.result ? req.result.value : null);
            req.onerror = () => reject(req.error);
        });
    },

    put: (key, value) => {
        return new Promise((resolve, reject) => {
            if (!db._instance) return reject('DB not open');
            const tx = db._instance.transaction(STORE_NAME, 'readwrite');
            const req = tx.objectStore(STORE_NAME).put({ key, value });
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    },

    atomicUpdate: (newSalt, newEncrypted) => {
        return new Promise((resolve, reject) => {
            if (!db._instance) return reject('DB not open');
            const tx = db._instance.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            store.put({ key: 'salt', value: Array.from(newSalt) });
            store.put({ key: 'entries', value: {
                iv: Array.from(newEncrypted.iv),
                data: Array.from(newEncrypted.data)
            } });
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
};