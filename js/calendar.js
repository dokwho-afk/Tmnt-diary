import { state, dom } from './state.js';
import { utils } from './utils.js';
import { entries } from './entries.js';
import { renderEntryCard } from './render.js';

export function renderCalendar() {
    const year = state.calendarDate.getFullYear();
    const month = state.calendarDate.getMonth();
    const monthNames = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
        'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

    if (dom.calendarMonthYear) {
        dom.calendarMonthYear.textContent = `${monthNames[month]} ${year}`;
    }

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const today = utils.getCurrentDate();

    let html = '';
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    weekdays.forEach(day => {
        html += `<div class="calendar-weekday">${day}</div>`;
    });

    const startOffset = firstDay === 0 ? 6 : firstDay - 1;

    // Дни предыдущего месяца
    for (let i = 0; i < startOffset; i++) {
        const day = daysInPrevMonth - startOffset + i + 1;
        html += `<div class="calendar-day other-month"><div class="day-number">${day}</div></div>`;
    }

    // Дни текущего месяца
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEntries = entries.getByDate(dateStr);
        const hasEntries = dayEntries.length > 0;
        const isSelected = state.selectedDate === dateStr;
        const isToday = dateStr === today;

        let classes = 'calendar-day';
        if (hasEntries) classes += ' has-entries';
        if (isSelected) classes += ' selected';
        if (isToday) classes += ' today';

        let indicator = '';
        if (hasEntries) {
            const dotClass = dayEntries.length > 2 ? 'multiple' : '';
            indicator = `<span class="day-indicator"><span class="dot ${dotClass}"></span></span>`;
        }

        let preview = '';
        if (hasEntries && dayEntries.length === 1) {
            preview = `<div class="entry-preview">${utils.escapeHtml(dayEntries[0].title)}</div>`;
        } else if (hasEntries && dayEntries.length > 1) {
            preview = `<div class="entry-preview">${dayEntries.length} записей</div>`;
        }

        html += `<div class="${classes}" data-date="${dateStr}">` +
                    `<div class="day-number">${day}</div>` +
                    `${indicator}${preview}` +
                `</div>`;
    }

    // Дни следующего месяца (добиваем до кратности 7)
    const totalCells = startOffset + daysInMonth;
    const remaining = (7 - (totalCells % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
        html += `<div class="calendar-day other-month"><div class="day-number">${i}</div></div>`;
    }

    if (dom.calendarGrid) {
        dom.calendarGrid.innerHTML = html;
    }

    document.querySelectorAll('.calendar-day:not(.other-month)').forEach(el => {
        el.addEventListener('click', () => {
            const date = el.dataset.date;
            if (date) {
                state.selectedDate = date;
                renderCalendar();
                renderCalendarEntries();
            }
        });
    });

    renderCalendarEntries();
}

export function renderCalendarEntries() {
    if (!dom.calendarEntries) return;
    if (!state.selectedDate) {
        dom.calendarEntries.innerHTML = `<div class="empty-state">
            <span class="big-icon">📅</span>
            <h3>Выберите дату</h3>
            <p>Нажмите на день в календаре, чтобы увидеть записи.</p>
        </div>`;
        return;
    }

    const dayEntries = entries.getByDate(state.selectedDate);
    if (dayEntries.length === 0) {
        dom.calendarEntries.innerHTML = `<div class="empty-state">
            <span class="big-icon">📭</span>
            <h3>Нет записей</h3>
            <p>За ${utils.formatDate(state.selectedDate)} записей нет.</p>
        </div>`;
        return;
    }

    const sorted = entries.sort(dayEntries, 'date-desc');
    dom.calendarEntries.innerHTML = sorted.map(entry => renderEntryCard(entry)).join('');
    document.querySelectorAll('#calendar-entries-list .entry-card').forEach(card => {
        card.classList.add('expanded');
    });
}