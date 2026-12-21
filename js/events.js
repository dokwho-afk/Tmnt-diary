import { state, dom } from './state.js';
import { utils } from './utils.js';
import { entries } from './entries.js';
import { renderAllEntries } from './render.js';
import { renderTags, updateBadges, updateAboutInfo } from './tags.js';
import { renderCalendar } from './calendar.js';
import { forceUpdateStorage } from './storage.js';
import { toggleEntry, viewMedia, mediaStore } from './media-viewer.js';
import { toggleExpandAll } from './pagination.js';
import { switchPage } from './navigation.js';
import { showRandomEntry, exitRandomMode } from './random.js';
import { clearSelectedTags } from './tags.js';
import { resetForm } from './form.js';
import { setupTagsAutocomplete } from './tags-autocomplete.js';
import { openDatetimeEditor } from './datetime-editor.js';
import { stopLiveClock } from './clock.js';
import { setupAutoSave } from './autosave.js';
import { renderSelectedTags } from './tags.js';
import { imageProcessor } from './image-processor.js';
import { MAX_IMAGE_DIM, MAX_IMAGE_SIZE, PBKDF2_ITERATIONS_NEW, PBKDF2_ITERATIONS_LEGACY } from './config.js';
import { cryptoLib } from './crypto.js';
import { db } from './db.js';

export function setupEvents() {
    if (state.isInitialized) return;
    state.isInitialized = true;

    // Навигация
    dom.navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const page = btn.dataset.page;
            if (page) switchPage(page);
        });
    });

    if (dom.btnRandom) dom.btnRandom.addEventListener('click', showRandomEntry);

    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && state.isRandomMode) exitRandomMode();
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            if (dom.pages.home && dom.pages.home.classList.contains('active')) {
                e.preventDefault();
                if (dom.btnSave) dom.btnSave.click();
            }
        }
    });

    // Счётчик символов
    if (dom.entryContent) {
        dom.entryContent.addEventListener('input', () => {
            if (dom.charCount) dom.charCount.textContent = dom.entryContent.value.length + ' символов';
            state.hasUnsavedChanges = true;
        });
    }

    // Установить текущие дату/время
    if (dom.btnSetCurrentDatetime) {
        dom.btnSetCurrentDatetime.addEventListener('click', () => {
            if (dom.entryDate) dom.entryDate.value = utils.getCurrentDate();
            if (dom.entryTime) dom.entryTime.value = utils.getCurrentTime();
        });
    }

    // Сохранение
    if (dom.btnSave) {
        dom.btnSave.addEventListener('click', handleSave);
    }

    // Отмена редактирования
    if (dom.btnCancelEdit) {
        dom.btnCancelEdit.addEventListener('click', () => {
            if (state.hasUnsavedChanges) {
                if (!confirm('У вас есть несохраненные изменения. Отменить редактирование?')) return;
            }
            resetForm();
        });
    }

    // Сортировка и поиск
    if (dom.sortSelect) dom.sortSelect.addEventListener('change', () => {
        state.currentPage = 1;
        renderAllEntries();
    });

    const debouncedSearch = utils.debounce(() => {
        state.currentPage = 1;
        renderAllEntries();
    }, 300);

    if (dom.searchInput) dom.searchInput.addEventListener('input', debouncedSearch);
    if (dom.expandAllBtn) dom.expandAllBtn.addEventListener('click', toggleExpandAll);
    if (dom.pagePrev) dom.pagePrev.addEventListener('click', () => goToPage(-1));
    if (dom.pageNext) dom.pageNext.addEventListener('click', () => goToPage(1));

    // Календарь
    if (dom.calendarPrev) {
        dom.calendarPrev.addEventListener('click', () => {
            state.calendarDate.setMonth(state.calendarDate.getMonth() - 1);
            state.selectedDate = null;
            renderCalendar();
        });
    }
    if (dom.calendarNext) {
        dom.calendarNext.addEventListener('click', () => {
            state.calendarDate.setMonth(state.calendarDate.getMonth() + 1);
            state.selectedDate = null;
            renderCalendar();
        });
    }

    if (dom.clearTagsBtn) dom.clearTagsBtn.addEventListener('click', clearSelectedTags);

    // Делегирование кликов
    document.addEventListener('click', handleDelegatedClick);
    document.addEventListener('click', handleMediaDeleteClick);

    // Эмодзи
    if (dom.emojiToggle) {
        dom.emojiToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dom.emojiPanel) dom.emojiPanel.classList.toggle('active');
        });
    }

    document.addEventListener('click', (e) => {
        if (dom.emojiPanel && dom.emojiToggle) {
            if (!dom.emojiPanel.contains(e.target) && e.target !== dom.emojiToggle) {
                dom.emojiPanel.classList.remove('active');
            }
        }
    });

    if (dom.emojiPanel) {
        dom.emojiPanel.addEventListener('click', (e) => {
            const item = e.target.closest('.emoji-item');
            if (!item) return;
            const emoji = item.dataset.emoji;
            const textarea = dom.entryContent;
            if (!textarea) return;

            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            textarea.value = textarea.value.substring(0, start) + emoji + textarea.value.substring(end);
            textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
            textarea.focus();

            if (dom.charCount) dom.charCount.textContent = textarea.value.length + ' символов';
            if (dom.emojiPanel) dom.emojiPanel.classList.remove('active');
            state.hasUnsavedChanges = true;
        });
    }

    // BBCode кнопки
    dom.bbBtns.forEach(btn => {
        btn.addEventListener('click', () => handleBBCodeClick(btn));
    });

    // Медиа-секция
    setupMediaToggle();

    // Автодополнение тегов
    setupTagsAutocomplete();

    // Экспорт/Импорт
    setupExportImport();

    // Смена пароля
    setupPasswordChange();
}

// === Вспомогательные обработчики ===

async function handleSave() {
    if (state.isSaving) return;
    if (!state.key) return;

    state.isSaving = true;
    dom.btnSave.disabled = true;

    try {
        const data = {
            title: dom.entryTitle ? dom.entryTitle.value.trim() || 'Без названия' : 'Без названия',
            content: dom.entryContent ? dom.entryContent.value : '',
            date: dom.entryDate ? dom.entryDate.value || utils.getCurrentDate() : utils.getCurrentDate(),
            time: dom.entryTime ? dom.entryTime.value || utils.getCurrentTime() : utils.getCurrentTime(),
            tags: [...state.selectedTagsList],
            media: {
                images: [],
                videos: dom.mediaVideo ? utils.splitUrls(dom.mediaVideo.value) : [],
                audio: dom.mediaAudio ? utils.splitUrls(dom.mediaAudio.value) : [],
                gifs: dom.mediaGif ? utils.splitUrls(dom.mediaGif.value) : [],
            },
            imageUrls: dom.mediaImageUrls ? utils.splitUrls(dom.mediaImageUrls.value) : []
        };

        data.content = utils.textToEmoji(data.content);
        data.title = utils.textToEmoji(data.title);

        const files = dom.mediaImage ? dom.mediaImage.files : [];
        let imageDataUrls = [];
        for (let i = 0; i < files.length; i++) {
            try {
                const result = await imageProcessor.compress(files[i], MAX_IMAGE_DIM, MAX_IMAGE_SIZE);
                imageDataUrls.push(result);
            } catch (e) {}
        }

        let urlImageDataUrls = [];
        for (const url of data.imageUrls) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 30000);
                const response = await fetch(url, { mode: 'cors', signal: controller.signal });
                clearTimeout(timeoutId);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const blob = await response.blob();
                if (!blob.type.startsWith('image/')) continue;
                if (blob.size > MAX_IMAGE_SIZE) continue;

                const base64 = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () => reject(new Error('Ошибка чтения'));
                    reader.readAsDataURL(blob);
                });
                const compressed = await imageProcessor.compressFromBase64(base64, MAX_IMAGE_DIM, MAX_IMAGE_SIZE);
                urlImageDataUrls.push(compressed);
            } catch (e) {}
        }

        const allImages = [...imageDataUrls, ...urlImageDataUrls];

        if (state.editingId) {
            const existing = entries.get(state.editingId);
            if (!existing) return;
            const updated = {
                ...existing,
                title: data.title,
                content: data.content,
                date: data.date || existing.date,
                time: data.time || existing.time,
                tags: data.tags,
                media: {
                    images: allImages.length ? [...existing.media.images, ...allImages] : existing.media.images,
                    videos: data.media.videos.length ? data.media.videos : existing.media.videos,
                    audio: data.media.audio.length ? data.media.audio : existing.media.audio,
                    gifs: data.media.gifs.length ? data.media.gifs : existing.media.gifs,
                },
                updatedAt: new Date().toISOString()
            };
            entries.save(updated);
            await entries.persist();
        } else {
            if (!data.content.trim()) {
                state.isSaving = false;
                dom.btnSave.disabled = false;
                return;
            }
            const newEntry = entries.create({
                title: data.title,
                content: data.content,
                date: data.date,
                time: data.time,
                tags: data.tags,
                media: {
                    images: allImages,
                    videos: data.media.videos,
                    audio: data.media.audio,
                    gifs: data.media.gifs,
                }
            });
            entries.save(newEntry);
            await entries.persist();
        }

        resetForm();
        renderAllEntries();
        renderTags();
        renderCalendar();
        updateBadges();
        updateAboutInfo();
        forceUpdateStorage();

    } catch (e) {
        console.error('Save error:', e);
    } finally {
        state.isSaving = false;
        dom.btnSave.disabled = false;
    }
}

function handleDelegatedClick(e) {
    // 1) Клик по медиа
    const mediaEl = e.target.closest('.entry-media-clickable');
    if (mediaEl) {
        e.stopPropagation();
        e.preventDefault();
        const mKey = mediaEl.dataset.mediaKey;
        const type = mediaEl.dataset.mediaType;
        const url = mediaStore.get(mKey);
        if (url) viewMedia(url, type);
        return;
    }

    // 2) Клик по шапке карточки
    const header = e.target.closest('.entry-header');
    if (header && !e.target.closest('.entry-actions')) {
        const card = header.closest('.entry-card');
        if (card) {
            toggleEntry(card);
            return;
        }
    }

    // 3) Кнопки действий
    const target = e.target.closest('[data-id]');
    if (!target) return;
    const id = target.dataset.id;

    if (target.classList.contains('btn-edit-entry')) {
        e.preventDefault();
        e.stopPropagation();
        handleEditEntry(id);
    } else if (target.classList.contains('btn-delete-entry')) {
        e.preventDefault();
        e.stopPropagation();
        handleDeleteEntry(id);
    } else if (target.classList.contains('btn-edit-datetime')) {
        e.preventDefault();
        e.stopPropagation();
        openDatetimeEditor(id);
    }
}

function handleEditEntry(id) {
    const entry = entries.get(id);
    if (!entry) return;

    if (state.hasUnsavedChanges) {
        if (!confirm('У вас есть несохраненные изменения. Продолжить редактирование?')) return;
    }

    state.editingId = id;
    if (dom.entryTitle) dom.entryTitle.value = entry.title || '';
    if (dom.entryContent) dom.entryContent.value = entry.content || '';
    if (dom.entryDate) dom.entryDate.value = entry.date || '';
    if (dom.entryTime) dom.entryTime.value = entry.time || '';

    stopLiveClock();

    state.selectedTagsList = [...(entry.tags || [])];
    renderSelectedTags();

    if (dom.mediaVideo) dom.mediaVideo.value = (entry.media.videos || []).join(', ');
    if (dom.mediaAudio) dom.mediaAudio.value = (entry.media.audio || []).join(', ');
    if (dom.mediaGif) dom.mediaGif.value = (entry.media.gifs || []).join(', ');
    if (dom.mediaImageUrls) dom.mediaImageUrls.value = '';

    if (dom.btnCancelEdit) dom.btnCancelEdit.style.display = 'inline-flex';
    if (dom.editIndicator) dom.editIndicator.classList.remove('hidden');
    if (dom.btnSave) dom.btnSave.textContent = '💾 Обновить запись';
    if (dom.charCount) dom.charCount.textContent = (entry.content || '').length + ' символов';

    state.hasUnsavedChanges = false;
    switchPage('home');
    if (dom.entryTitle) dom.entryTitle.focus();
}

function handleDeleteEntry(id) {
    if (!confirm('Удалить эту запись навсегда?')) return;

    if (state.isRandomMode && state.randomEntryId === id) exitRandomMode();

    entries.delete(id);
    entries.persist();

    renderAllEntries();
    renderTags();
    renderCalendar();
    updateBadges();
    updateAboutInfo();

    if (state.editingId === id) resetForm();
    forceUpdateStorage();
}

function handleMediaDeleteClick(e) {
    const btn = e.target.closest('.delete-media-btn');
    if (!btn) return;
    e.stopPropagation();
    e.preventDefault();
    const entry = entries.get(btn.dataset.id);
    if (!entry) return;

    const mediaArray = entry.media[btn.dataset.type];
    if (!mediaArray || !Array.isArray(mediaArray) || mediaArray.length <= parseInt(btn.dataset.index)) return;

    const labels = { images: 'изображение', videos: 'видео', audio: 'аудио', gifs: 'GIF' };
    const label = labels[btn.dataset.type] || 'файл';

    if (!confirm(`Удалить ${label} #${parseInt(btn.dataset.index) + 1} из записи "${entry.title}"?`)) return;

    entry.media[btn.dataset.type].splice(parseInt(btn.dataset.index), 1);
    entry.updatedAt = new Date().toISOString();
    entries.persist();

    renderAllEntries();
    renderTags();
    renderCalendar();
    updateBadges();
    updateAboutInfo();
    forceUpdateStorage();
}

function handleBBCodeClick(btn) {
    const textarea = dom.entryContent;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.substring(start, end);
    let open, close;
    const tag = btn.dataset.tag;

    switch (tag) {
        case 'date': {
            if (textarea.value.includes('[date]')) return;
            const now = new Date();
            const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
                'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
            open = `[date]${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}[/date]`;
            close = '';
            break;
        }
        case 'time': {
            if (textarea.value.includes('[time]')) return;
            open = `[time]${new Date().toTimeString().slice(0, 8)}[/time]`;
            close = '';
            break;
        }
        case 'size=large':
            open = '[size=large]'; close = '[/size]'; break;
        case 'size=x-large':
            open = '[size=x-large]'; close = '[/size]'; break;
        case 'color=red': {
            const color = prompt('Введите цвет (red, #ff0000, blue):', 'red');
            if (color === null) return;
            open = `[color=${color}]`; close = '[/color]';
            break;
        }
        default:
            open = `[${tag}]`; close = `[/${tag}]`;
    }

    if (tag === 'date' || tag === 'time') {
        textarea.value = textarea.value.substring(0, start) + open + textarea.value.substring(end);
        textarea.selectionStart = textarea.selectionEnd = start + open.length;
        textarea.focus();
        if (dom.charCount) dom.charCount.textContent = textarea.value.length + ' символов';
        state.hasUnsavedChanges = true;
        return;
    }

    const replacement = selected ? open + selected + close : open + close;
    textarea.value = textarea.value.substring(0, start) + replacement + textarea.value.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start + (selected ? replacement.length : open.length);
    textarea.focus();

    if (dom.charCount) dom.charCount.textContent = textarea.value.length + ' символов';
    state.hasUnsavedChanges = true;
}

function setupMediaToggle() {
    let mediaVisible = false;
    if (dom.mediaToggle) {
        dom.mediaToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            mediaVisible = !mediaVisible;
            if (dom.mediaSection) dom.mediaSection.style.display = mediaVisible ? 'flex' : 'none';
            if (dom.mediaArrow) dom.mediaArrow.classList.toggle('open', mediaVisible);
            if (dom.mediaToggle) {
                dom.mediaToggle.querySelector('span:first-child').textContent = mediaVisible ? '📎 Скрыть' : '📎 Дополнительно';
            }
        });
    }
}

function setupExportImport() {
    if (dom.btnExport) {
        dom.btnExport.addEventListener('click', async () => {
            if (!state.key || !state.password) return;
            try {
                const exportSalt = cryptoLib.generateSalt();
                const exportKey = await cryptoLib.deriveKey(state.password, exportSalt, PBKDF2_ITERATIONS_NEW);
                const encrypted = await cryptoLib.encrypt({ entries: state.entries }, exportKey);

                const exportObj = {
                    version: '2.0',
                    salt: Array.from(exportSalt),
                    iv: Array.from(encrypted.iv),
                    data: Array.from(encrypted.data),
                    timestamp: new Date().toISOString(),
                    entryCount: state.entries.length
                };

                const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                const now = new Date();
                const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
                    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
                a.download = `tmnt-diary-backup-${now.getDate()}-${months[now.getMonth()]}-${now.getFullYear()}.json`;
                a.click();
                URL.revokeObjectURL(url);
            } catch (e) {
                console.error('Export error:', e);
            }
        });
    }

    if (dom.importFile) {
        dom.importFile.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (dom.importFileName) {
                if (file) {
                    dom.importFileName.textContent = file.name + ' (' + utils.formatBytes(file.size) + ')';
                    dom.importFileName.className = 'file-name has-file';
                    if (dom.importStatus) {
                        dom.importStatus.textContent = '✅ Файл выбран. Нажмите "Восстановить" для импорта.';
                        dom.importStatus.className = 'import-status success';
                    }
                } else {
                    dom.importFileName.textContent = 'Файл не выбран';
                    dom.importFileName.className = 'file-name';
                    if (dom.importStatus) {
                        dom.importStatus.textContent = '';
                        dom.importStatus.className = 'import-status';
                    }
                }
            }
        });
    }

    if (dom.btnImportClear) {
        dom.btnImportClear.addEventListener('click', () => {
            if (dom.importFile) dom.importFile.value = '';
            if (dom.importFileName) {
                dom.importFileName.textContent = 'Файл не выбран';
                dom.importFileName.className = 'file-name';
            }
            if (dom.importStatus) {
                dom.importStatus.textContent = '';
                dom.importStatus.className = 'import-status';
            }
            if (dom.importProgress) dom.importProgress.style.display = 'none';
        });
    }

    if (dom.btnImport) {
        dom.btnImport.addEventListener('click', handleImport);
    }
}

async function handleImport() {
    if (!dom.importFile || !dom.importFile.files.length) {
        if (dom.importStatus) {
            dom.importStatus.textContent = '⚠️ Выберите JSON-файл.';
            dom.importStatus.className = 'import-status error';
        }
        return;
    }
    if (!state.key || !state.password) {
        if (dom.importStatus) {
            dom.importStatus.textContent = '⚠️ Ключ шифрования или пароль не активны.';
            dom.importStatus.className = 'import-status error';
        }
        return;
    }

    const file = dom.importFile.files[0];
    if (dom.importProgress) {
        dom.importProgress.style.display = 'block';
        dom.importProgressFill.style.width = '0%';
        dom.importProgressText.textContent = 'Чтение файла... 0%';
    }
    if (dom.importStatus) {
        dom.importStatus.textContent = '⏳ Чтение файла...';
        dom.importStatus.className = 'import-status info';
    }

    try {
        const totalSize = file.size;
        let text = '';
        const reader = new FileReader();

        reader.onprogress = (e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / totalSize) * 100);
                if (dom.importProgressFill) dom.importProgressFill.style.width = Math.min(percent, 100) + '%';
                if (dom.importProgressText) {
                    dom.importProgressText.textContent = `Чтение файла... ${percent}% (${utils.formatBytes(e.loaded)} из ${utils.formatBytes(totalSize)})`;
                }
            }
        };

        const readFile = () => new Promise((resolve, reject) => {
            reader.onload = (e) => { text = e.target.result; resolve(); };
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });

        await readFile();

        if (dom.importProgressText) dom.importProgressText.textContent = 'Файл прочитан. Обработка данных...';
        const data = JSON.parse(text);

        if (!data.version || !data.salt || !data.iv || !data.data) {
            throw new Error('Неверный формат файла.');
        }
        if (data.version !== '2.0' && data.version !== '1.0') {
            throw new Error('Неподдерживаемая версия файла.');
        }

        if (dom.importProgressText) dom.importProgressText.textContent = 'Расшифровка данных...';
        if (dom.importStatus) {
            dom.importStatus.textContent = '⏳ Расшифровка данных...';
            dom.importStatus.className = 'import-status info';
        }

        const salt = new Uint8Array(data.salt);
        const iv = new Uint8Array(data.iv);
        const encrypted = new Uint8Array(data.data);

        let key;
        if (data.version === '2.0') {
            key = await cryptoLib.deriveKey(state.password, salt, PBKDF2_ITERATIONS_NEW);
        } else {
            try {
                key = await cryptoLib.deriveKey(state.password, salt, PBKDF2_ITERATIONS_LEGACY);
            } catch (e) {
                key = state.key;
            }
        }

        let decrypted;
        try {
            decrypted = await cryptoLib.decrypt({ iv, data: encrypted }, key);
        } catch (e) {
            if (data.version === '1.0') {
                try {
                    const fallbackKey = await cryptoLib.deriveKey(state.password, salt, PBKDF2_ITERATIONS_NEW);
                    decrypted = await cryptoLib.decrypt({ iv, data: encrypted }, fallbackKey);
                } catch (e2) {
                    throw new Error('Не удалось расшифровать данные. Проверьте пароль.');
                }
            } else {
                throw new Error('Не удалось расшифровать данные. Проверьте пароль.');
            }
        }

        if (!decrypted.entries || !Array.isArray(decrypted.entries)) {
            throw new Error('Некорректные данные.');
        }

        if (!confirm(`Импортировать ${decrypted.entries.length} записей?\n\nТекущие записи (${state.entries.length}) будут заменены.\nРазмер файла: ${utils.formatBytes(totalSize)}`)) {
            if (dom.importStatus) {
                dom.importStatus.textContent = '⏹ Импорт отменён';
                dom.importStatus.className = 'import-status info';
            }
            if (dom.importProgress) dom.importProgress.style.display = 'none';
            return;
        }

        state.entries = decrypted.entries;
        state.currentPage = 1;
        if (state.isRandomMode) exitRandomMode();

        const newEncrypted = await cryptoLib.encrypt({ entries: state.entries }, state.key);
        await db.put('salt', Array.from(state.salt));
        await db.put('entries', {
            iv: Array.from(newEncrypted.iv),
            data: Array.from(newEncrypted.data)
        });

        renderAllEntries();
        renderTags();
        renderCalendar();
        updateBadges();
        updateAboutInfo();
        forceUpdateStorage();

        if (dom.importFile) dom.importFile.value = '';
        if (dom.importFileName) {
            dom.importFileName.textContent = 'Файл не выбран';
            dom.importFileName.className = 'file-name';
        }
        if (dom.importProgress) {
            dom.importProgressFill.style.width = '100%';
            dom.importProgressText.textContent = '✅ Готово!';
            setTimeout(() => { dom.importProgress.style.display = 'none'; }, 2000);
        }
        if (dom.importStatus) {
            dom.importStatus.textContent = `✅ Импортировано ${state.entries.length} записей!`;
            dom.importStatus.className = 'import-status success';
        }

    } catch (e) {
        if (dom.importStatus) {
            dom.importStatus.textContent = '❌ ' + e.message;
            dom.importStatus.className = 'import-status error';
        }
        if (dom.importProgress) {
            dom.importProgressFill.style.width = '100%';
            dom.importProgressFill.style.background = '#ff5252';
            dom.importProgressText.textContent = '❌ Ошибка: ' + e.message;
            setTimeout(() => {
                dom.importProgress.style.display = 'none';
                if (dom.importProgressFill) dom.importProgressFill.style.background = 'var(--green-tmnt)';
            }, 3000);
        }
    }
}

function setupPasswordChange() {
    if (!dom.btnChangePw) return;

    dom.btnChangePw.addEventListener('click', async () => {
        const old = dom.pwOld ? dom.pwOld.value : '';
        const newPw = dom.pwNew ? dom.pwNew.value : '';
        const confirmPw = dom.pwNewConfirm ? dom.pwNewConfirm.value : '';

        const setStatus = (msg, color) => {
            if (dom.pwChangeStatus) {
                dom.pwChangeStatus.textContent = msg;
                dom.pwChangeStatus.style.color = color || 'var(--text-muted)';
            }
        };

        if (!old || !newPw || !confirmPw) {
            setStatus('⚠️ Заполните все поля.', '#ff5252');
            return;
        }
        if (newPw.length < 6) {
            setStatus('⚠️ Пароль должен быть минимум 6 символов.', '#ff5252');
            return;
        }
        if (newPw !== confirmPw) {
            setStatus('⚠️ Пароли не совпадают.', '#ff5252');
            return;
        }

        dom.btnChangePw.disabled = true;
        setStatus('⏳ Проверка текущего пароля...', 'var(--orange-bright)');

        try {
            const salt = await db.get('salt');
            if (!salt) throw new Error('Соль не найдена.');
            const encrypted = await db.get('entries');
            if (!encrypted) throw new Error('Данные не найдены.');

            let oldKey, data;
            try {
                oldKey = await cryptoLib.deriveKey(old, new Uint8Array(salt), PBKDF2_ITERATIONS_NEW);
                data = await cryptoLib.decrypt({
                    iv: new Uint8Array(encrypted.iv),
                    data: new Uint8Array(encrypted.data)
                }, oldKey);
            } catch (e) {
                // Fallback на legacy-итерации
                oldKey = await cryptoLib.deriveKey(old, new Uint8Array(salt), PBKDF2_ITERATIONS_LEGACY);
                data = await cryptoLib.decrypt({
                    iv: new Uint8Array(encrypted.iv),
                    data: new Uint8Array(encrypted.data)
                }, oldKey);
            }

            setStatus('⏳ Шифрование новым паролем...', 'var(--orange-bright)');

            const newSalt = cryptoLib.generateSalt();
            const newKey = await cryptoLib.deriveKey(newPw, newSalt, PBKDF2_ITERATIONS_NEW);
            const newEncrypted = await cryptoLib.encrypt(data, newKey);

            await db.atomicUpdate(newSalt, newEncrypted);

            state.password = newPw;
            state.key = newKey;
            state.salt = newSalt;
            state.entries = data.entries || [];

            setStatus('✅ Пароль успешно изменён!', 'var(--green-tmnt)');
            if (dom.pwOld) dom.pwOld.value = '';
            if (dom.pwNew) dom.pwNew.value = '';
            if (dom.pwNewConfirm) dom.pwNewConfirm.value = '';

            renderAllEntries();
            renderTags();
            renderCalendar();
            updateBadges();
            updateAboutInfo();
            forceUpdateStorage();

        } catch (e) {
            console.error('Password change error:', e);
            setStatus('❌ ' + (e.message || 'Не удалось сменить пароль. Проверьте текущий пароль.'), '#ff5252');
        } finally {
            dom.btnChangePw.disabled = false;
        }
    });
}