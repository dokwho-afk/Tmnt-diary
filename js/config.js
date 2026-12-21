// ============================================================
//  TMNT DIARY — КОНФИГУРАЦИЯ
//  js/config.js
// ============================================================

// ---------- IndexedDB ----------
export const DB_NAME = 'tmnt_diary';
export const STORE_NAME = 'store';
export const DB_VERSION = 1;

// ---------- Криптография ----------
// Новые пароли (и новая соль) используют 600 000 итераций.
// Legacy — для старых записей, созданных до миграции.
export const PBKDF2_ITERATIONS_NEW = 600000;
export const PBKDF2_ITERATIONS_LEGACY = 100000;

// ---------- Безопасность входа ----------
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_COOLDOWN = 30000; // 30 секунд

// ---------- Пагинация ----------
export const ENTRIES_PER_PAGE = 10;

// ---------- Черновик (автосохранение) ----------
export const DRAFT_KEY = 'tmnt_diary_draft';
export const DRAFT_TTL = 24 * 60 * 60 * 1000; // 24 часа

// ---------- UI-состояние ----------
export const EXPAND_KEY = 'tmnt_diary_expanded';

// ---------- Изображения ----------
export const MAX_IMAGE_DIM = 1200;                       // макс. сторона, px
export const MAX_IMAGE_SIZE = 2 * 1024 * 1024;           // 2 МБ