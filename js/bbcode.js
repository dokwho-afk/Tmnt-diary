import { utils } from './utils.js';

// Whitelist допустимых цветов (безопасно для style="color:...")
const ALLOWED_COLORS = new Set([
    'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink',
    'white', 'black', 'gray', 'grey', 'cyan', 'magenta', 'brown',
    'lime', 'navy', 'teal', 'maroon', 'olive', 'silver', 'aqua', 'fuchsia'
]);

function sanitizeColor(raw) {
    if (!raw) return null;
    const c = String(raw).trim().toLowerCase();
    if (ALLOWED_COLORS.has(c)) return c;
    // Разрешаем hex-цвета #rgb / #rrggbb
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) return c;
    return null;
}

export const bbcode = {
    parse: (text) => {
        if (!text) return '';
        let processed = utils.textToEmoji(text);
        let html = utils.escapeHtml(processed);

        html = html.replace(/\[url=([^\]]+)\](.*?)\[\/url\]/gi, (m, url, content) => {
            const safeUrl = utils.safeUrl(url);
            if (safeUrl === '#') {
                return `<span class="text-muted">[небезопасная ссылка]</span>${utils.escapeHtml(content || url)}`;
            }
            return `<a href="${utils.escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer" class="bb-link">${utils.escapeHtml(content || url)}</a>`;
        });

        html = html.replace(/\[url\](.*?)\[\/url\]/gi, (m, url) => {
            const safeUrl = utils.safeUrl(url);
            if (safeUrl === '#') {
                return `<span class="text-muted">[небезопасная ссылка]</span>${utils.escapeHtml(url)}`;
            }
            return `<a href="${utils.escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer" class="bb-link">${utils.escapeHtml(url)}</a>`;
        });

        html = html.replace(/\[b\](.*?)\[\/b\]/gi, '<strong>$1</strong>');
        html = html.replace(/\[i\](.*?)\[\/i\]/gi, '<em>$1</em>');
        html = html.replace(/\[u\](.*?)\[\/u\]/gi, '<u>$1</u>');
        html = html.replace(/\[s\](.*?)\[\/s\]/gi, '<s>$1</s>');

        html = html.replace(/\[size=([^\]]+)\](.*?)\[\/size\]/gi, (m, size, content) => {
            const s = String(size).trim().toLowerCase();
            const fontSize = s === 'large' ? '20px' : s === 'x-large' ? '28px' : '16px';
            return `<span style="font-size:${fontSize}">${content}</span>`;
        });

        html = html.replace(/\[color=([^\]]+)\](.*?)\[\/color\]/gi, (m, color, content) => {
            const safeColor = sanitizeColor(color);
            if (!safeColor) return content;
            return `<span style="color:${safeColor}">${content}</span>`;
        });

        html = html.replace(/\[date\](.*?)\[\/date\]/gi, '<span style="color:var(--green-tmnt);">📅 $1</span>');
        html = html.replace(/\[time\](.*?)\[\/time\]/gi, '<span style="color:var(--orange-bright);">⏰ $1</span>');

        html = html.replace(/\n/g, '<br>');
        return html;
    }
};