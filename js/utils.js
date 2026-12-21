// ============================================================
//  TMNT DIARY — УТИЛИТЫ
// ============================================================

const EMOJI_MAP = {
    ':)': '😊', ':-)': '😊', ':(': '☹️', ':-(': '☹️',
    ':D': '😃', ':-D': '😃', ';)': '😉', ';-)': '😉',
    ':P': '😛', ':p': '😛', ':-P': '😛',
    ':O': '😮', ':o': '😮', ':-O': '😮',
    '8)': '😎', 'B)': '😎',
    '<3': '❤️', '</3': '💔',
    ':((': '😢', ':(((': '😭',
    ':3': '🐱', ':]': '🙂', ':[': '😐',
    '|;)': '😏', '>:(': '😠', '>:-(': '😠',
    ':rocket:': '🚀', ':fire:': '🔥', ':turtle:': '🐢',
    ':pizza:': '🍕', ':heart:': '❤️', ':star:': '⭐',
    ':check:': '✅', ':cross:': '❌', ':warning:': '⚠️',
    ':smile:': '😊', ':laugh:': '😂', ':cry:': '😢'
};

const SAFE_LOCAL_STORAGE_FALLBACK = new Map();

export const utils = {
    // ---------- Идентификаторы ----------
    generateId: () => {
        if (window.crypto && window.crypto.randomUUID) {
            return window.crypto.randomUUID();
        }
        // fallback
        return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    },

    // ---------- Дата / время ----------
    getCurrentDate: () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    getCurrentTime: () => {
        const d = new Date();
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    },

    formatDate: (dateStr) => {
        if (!dateStr) return '—';
        const parts = String(dateStr).split('-');
        if (parts.length !== 3) return dateStr;
        const [year, month, day] = parts;
        const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
            'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
        const mIdx = parseInt(month, 10) - 1;
        if (mIdx < 0 || mIdx > 11) return dateStr;
        return `${parseInt(day, 10)} ${months[mIdx]} ${year}`;
    },

    // ---------- Размеры ----------
    formatBytes: (bytes) => {
        if (bytes === 0 || bytes === null || bytes === undefined) return '0 Б';
        if (typeof bytes !== 'number' || isNaN(bytes) || bytes < 0) return 'н/д';
        const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        const idx = Math.min(i, units.length - 1);
        const value = bytes / Math.pow(1024, idx);
        return (idx === 0 ? value : value.toFixed(value < 10 ? 2 : 1)) + ' ' + units[idx];
    },

    // ---------- Экранирование ----------
    escapeHtml: (str) => {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    escapeAttr: (str) => {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    // ---------- Безопасные URL ----------
    // Разрешены: http, https, mailto, tel и data:image/* (для встроенных картинок)
    safeUrl: (url) => {
        if (!url) return '#';
        const raw = String(url).trim();
        if (!raw) return '#';

        // data: — только изображения
        if (/^data:/i.test(raw)) {
            if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml|bmp|avif);/i.test(raw)) {
                return raw;
            }
            return '#';
        }

        // Относительные ссылки без схемы — тоже небезопасно в контексте BBCode,
        // но разрешим только если начинается с http(s)://, mailto:, tel:
        if (/^https?:\/\//i.test(raw)) return raw;
        if (/^mailto:/i.test(raw)) return raw;
        if (/^tel:/i.test(raw)) return raw;

        // Явно блокируем опасные схемы
        if (/^\s*(javascript|vbscript|data|file|blob):/i.test(raw)) return '#';

        // Остальное (без схемы) — считаем небезопасным
        return '#';
    },

    // ---------- localStorage ----------
    safeLocalStorage: {
        getItem: (key) => {
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    return window.localStorage.getItem(key);
                }
            } catch (e) { /* приватный режим / заблокировано */ }
            return SAFE_LOCAL_STORAGE_FALLBACK.has(key) ? SAFE_LOCAL_STORAGE_FALLBACK.get(key) : null;
        },
        setItem: (key, value) => {
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    window.localStorage.setItem(key, value);
                    return;
                }
            } catch (e) { /* quota / privatный режим */ }
            SAFE_LOCAL_STORAGE_FALLBACK.set(key, value);
        },
        removeItem: (key) => {
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    window.localStorage.removeItem(key);
                    return;
                }
            } catch (e) {}
            SAFE_LOCAL_STORAGE_FALLBACK.delete(key);
        }
    },

    // ---------- Дебаунс ----------
    debounce: (fn, delay = 300) => {
        let timer = null;
        return function (...args) {
            const ctx = this;
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(ctx, args), delay);
        };
    },

    // ---------- Разбиение списка URL ----------
    splitUrls: (str) => {
        if (!str) return [];
        return String(str)
            .split(/[\s,;\n]+/)
            .map(s => s.trim())
            .filter(Boolean);
    },

    // ---------- Текстовые смайлы → эмодзи ----------
    textToEmoji: (text) => {
        if (!text) return '';
        let result = String(text);

        // Сначала :keyword:
        result = result.replace(/:([a-z][a-z0-9_]*):/gi, (match, name) => {
            const key = ':' + name.toLowerCase() + ':';
            return EMOJI_MAP[key] || match;
        });

        // Потом ASCII-смайлы (только целые слова, чтобы не ломать слова)
        // Используем границы, но не \b (символы не буквы), поэтому через пробел/начало/конец
        const asciiEmojis = [':)', ':-)', ':(', ':-(' ,':D', ':-D', ';)', ';-)', ':P', ':p', ':-P', ':O', ':o', ':-O', '8)', 'B)', '<3', '</3', ':((', ':(((', ':3', ':]', ':[', '|;)', '>:(', '>:-('];
        for (const emo of asciiEmojis) {
            const escaped = emo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, 'g');
            result = result.replace(re, (m, prefix) => prefix + (EMOJI_MAP[emo] || emo));
        }

        return result;
    },

    // ---------- Тосты ----------
    showToast: (message, type = 'info', duration = 2500) => {
        const toast = document.getElementById('toast');
        if (!toast) {
            // fallback — просто в консоль
            console.log(`[Toast ${type}] ${message}`);
            return;
        }
        toast.textContent = message;
        toast.className = 'toast show' + (type === 'error' ? ' error' : type === 'success' ? ' success' : '');
        clearTimeout(toast._hideTimer);
        toast._hideTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    }
};