// ============================================================
//  TMNT DIARY — ОБРАБОТКА ИЗОБРАЖЕНИЙ
// ============================================================
import { utils } from './utils.js';

export const imageProcessor = {
    /**
     * Сжимает File/Blob в dataURL с ограничением по стороне и размеру.
     * @param {File|Blob} file
     * @param {number} maxDim     — макс. сторона (px)
     * @param {number} maxSize    — макс. размер файла (байт)
     * @returns {Promise<string>} — dataURL
     */
    compress: async (file, maxDim, maxSize) => {
        if (!file) throw new Error('Файл не передан');
        if (!file.type || !file.type.startsWith('image/')) {
            throw new Error('Не изображение');
        }

        const dataUrl = await readFileAsDataURL(file);
        return imageProcessor.compressFromBase64(dataUrl, maxDim, maxSize);
    },

    /**
     * Сжимает dataURL (base64) с ограничением по стороне и размеру.
     */
    compressFromBase64: async (dataUrl, maxDim, maxSize) => {
        const img = await loadImage(dataUrl);

        let { width, height } = img;
        const ratio = Math.min(1, maxDim / Math.max(width, height));
        width  = Math.max(1, Math.round(width  * ratio));
        height = Math.max(1, Math.round(height * ratio));

        // GIF не пережимаем — он потеряет анимацию
        if (/^data:image\/gif;/i.test(dataUrl)) {
            return dataUrl;
        }

        // Сначала пробуем WebP (лучшее сжатие), потом JPEG
        let result = drawToCanvas(img, width, height, 'image/webp', 0.82);
        if (!result || result.length > maxSize * 1.37) {
            // WebP не поддерживается или слишком большой — пробуем JPEG
            result = drawToCanvas(img, width, height, 'image/jpeg', 0.8);
        }

        // Если всё ещё больше maxSize — уменьшаем качество пошагово
        let quality = 0.7;
        while (result && result.length > maxSize * 1.37 && quality > 0.3) {
            result = drawToCanvas(img, width, height, 'image/jpeg', quality);
            quality -= 0.1;
        }

        if (!result) {
            throw new Error('Не удалось сжать изображение');
        }

        return result;
    }
};

// ---------- Вспомогательные функции ----------
function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload  = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Ошибка чтения файла'));
        reader.readAsDataURL(file);
    });
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload  = () => resolve(img);
        img.onerror = () => reject(new Error('Не удалось загрузить изображение'));
        img.src = src;
    });
}

function drawToCanvas(img, width, height, mime, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Для JPEG — белый фон (иначе прозрачные PNG превратятся в чёрные)
    if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
    }

    try {
        ctx.drawImage(img, 0, 0, width, height);
        return canvas.toDataURL(mime, quality);
    } catch (e) {
        return null;
    }
}