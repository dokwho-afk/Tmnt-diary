import { entries } from './entries.js';
import { renderAllEntries } from './render.js';
import { renderTags } from './tags.js';
import { renderCalendar } from './calendar.js';
import { forceUpdateStorage } from './storage.js';
import { updateAboutInfo } from './tags.js';

export function openDatetimeEditor(id) {
    const entry = entries.get(id);
    if (!entry) return;

    const [year, month, day] = entry.date.split('-').map(Number);
    const timeParts = entry.time.split(':');
    const hours = parseInt(timeParts[0]) || 0;
    const minutes = parseInt(timeParts[1]) || 0;
    const seconds = parseInt(timeParts[2]) || 0;

    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.85);
        display: flex; align-items: center; justify-content: center;
        z-index: 10001; padding: 20px;
        animation: fadeIn 0.3s ease;
    `;

    const content = document.createElement('div');
    content.style.cssText = `
        max-width: 500px; width: 100%;
        background: var(--bg-panel); border-radius: 16px;
        padding: 30px 32px;
        border: 2px solid var(--border-comic);
        box-shadow: 0 0 60px rgba(0,0,0,0.8);
    `;

    content.innerHTML = `
        <h3 style="font-family:'Bangers',cursive;font-size:24px;color:var(--green-tmnt);margin-bottom:20px;text-align:center;">
            🕒 Изменить дату и время
        </h3>
        <div style="margin-bottom:16px;">
            <label style="display:block;font-weight:700;font-size:13px;color:var(--text-muted);margin-bottom:6px;">📅 Дата</label>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
                ${['День','Месяц','Год'].map((label, idx) => `
                    <div style="flex:1;min-width:80px;">
                        <label style="display:block;font-size:12px;color:var(--text-muted);margin-bottom:3px;">${label}</label>
                        <select id="edit-${['day','month','year'][idx]}" style="width:100%;padding:8px 12px;border-radius:6px;border:2px solid var(--border-comic);background:var(--bg-dark);color:var(--text-light);font-size:14px;outline:none;">
                            ${idx === 0 ? Array.from({length:31}, (_, i) => i+1).map(d =>
                                `<option value="${d}" ${d === day ? 'selected' : ''}>${d}</option>`
                            ).join('') :
                            idx === 1 ? ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'].map((m, i) =>
                                `<option value="${i+1}" ${i+1 === month ? 'selected' : ''}>${m}</option>`
                            ).join('') :
                            Array.from({length:21}, (_, i) => year-10+i).map(y =>
                                `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`
                            ).join('')}
                        </select>
                    </div>
                `).join('')}
            </div>
        </div>
        <div style="margin-bottom:20px;">
            <label style="display:block;font-weight:700;font-size:13px;color:var(--text-muted);margin-bottom:6px;">⏰ Время</label>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
                ${['Часы','Минуты','Секунды'].map((label, idx) => `
                    <div style="flex:1;min-width:60px;">
                        <label style="display:block;font-size:12px;color:var(--text-muted);margin-bottom:3px;">${label}</label>
                        <select id="edit-${['hours','minutes','seconds'][idx]}" style="width:100%;padding:8px 12px;border-radius:6px;border:2px solid var(--border-comic);background:var(--bg-dark);color:var(--text-light);font-size:14px;outline:none;">
                            ${Array.from({length: idx === 0 ? 24 : 60}, (_, i) => i).map(v =>
                                `<option value="${String(v).padStart(2,'0')}" ${v === (idx === 0 ? hours : idx === 1 ? minutes : seconds) ? 'selected' : ''}>${String(v).padStart(2,'0')}</option>`
                            ).join('')}
                        </select>
                    </div>
                `).join('')}
            </div>
        </div>
        <div id="edit-datetime-error" style="color:#ff5252;font-size:13px;margin-bottom:10px;min-height:18px;text-align:center;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
            <button id="edit-datetime-cancel" class="btn-secondary" style="padding:10px 24px;">Отмена</button>
            <button id="edit-datetime-confirm" class="btn-primary" style="padding:10px 24px;">✅ Сохранить</button>
        </div>
    `;

    modal.appendChild(content);
    document.body.appendChild(modal);

    const style = document.createElement('style');
    style.textContent = `@keyframes fadeIn { from { opacity:0; transform:scale(0.9); } to { opacity:1; transform:scale(1); } }`;
    document.head.appendChild(style);

    // escHandler объявляем до close, чтобы close мог его удалить
    let escHandler = null;

    const close = () => {
        if (document.body.contains(modal)) document.body.removeChild(modal);
        if (document.head.contains(style)) document.head.removeChild(style);
        if (escHandler) {
            document.removeEventListener('keydown', escHandler);
            escHandler = null;
        }
    };

    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.getElementById('edit-datetime-cancel').addEventListener('click', close);

    document.getElementById('edit-datetime-confirm').addEventListener('click', () => {
        const errEl = document.getElementById('edit-datetime-error');
        const newDay = parseInt(document.getElementById('edit-day').value, 10);
        const newMonth = parseInt(document.getElementById('edit-month').value, 10);
        const newYear = parseInt(document.getElementById('edit-year').value, 10);
        const newHours = document.getElementById('edit-hours').value;
        const newMinutes = document.getElementById('edit-minutes').value;
        const newSeconds = document.getElementById('edit-seconds').value;

        const maxDay = new Date(newYear, newMonth, 0).getDate();
        if (newDay > maxDay) {
            if (errEl) errEl.textContent = `В ${newMonth}-м месяце ${newYear} года только ${maxDay} дней.`;
            return;
        }

        entry.date = `${String(newYear).padStart(4,'0')}-${String(newMonth).padStart(2,'0')}-${String(newDay).padStart(2,'0')}`;
        entry.time = `${newHours}:${newMinutes}:${newSeconds}`;
        entry.updatedAt = new Date().toISOString();

        entries.persist();
        renderAllEntries();
        renderTags();
        renderCalendar();
        forceUpdateStorage();
        updateAboutInfo();
        close();
    });

    escHandler = (e) => {
        if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', escHandler);
}