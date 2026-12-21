// ============================================================
//  ГЛОБАЛЬНОЕ СОСТОЯНИЕ
// ============================================================
export const state = {
    password: null,
    salt: null,
    key: null,
    entries: [],
    editingId: null,
    db: null,
    expandedAll: false,
    selectedTags: [],
    isInitialized: false,
    calendarDate: new Date(),
    selectedDate: null,
    currentPage: 1,
    filteredEntries: [],
    selectedTagsList: [],
    allTags: new Set(),
    isRandomMode: false,
    randomEntryId: null,
    isSearchingForRandom: false,
    loginAttempts: 0,
    lastLoginAttempt: 0,
    isLocked: false,
    hasUnsavedChanges: false,
    isSaving: false,
    mediaViewerElements: []
};

// Реестр DOM-элементов (заполняется в main.js)
export const dom = {};