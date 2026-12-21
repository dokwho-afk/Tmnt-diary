import { state, dom } from './state.js';
import { utils } from './utils.js';
import { renderSelectedTags } from './tags.js';

export function setupTagsAutocomplete() {
    const tagsInput = dom.entryTags;
    if (!tagsInput) return;

    function addTag(rawTag) {
        const tag = rawTag.trim().replace(/^#/, '');
        if (!tag) return false;
        if (tag.length > 30) {
            utils.showToast('Тег слишком длинный (макс. 30 символов)', 'error');
            return false;
        }
        if (state.selectedTagsList.some(t => t.toLowerCase() === tag.toLowerCase())) {
            return false;
        }
        state.selectedTagsList.push(tag);
        renderSelectedTags();
        state.hasUnsavedChanges = true;
        return true;
    }

    function renderSuggestions(text) {
        const list = dom.tagAutocompleteList;
        if (!list) return;
        const query = text.trim().toLowerCase();
        const availableTags = Array.from(state.allTags).filter(tag =>
            tag.toLowerCase().includes(query) &&
            !state.selectedTagsList.some(t => t.toLowerCase() === tag.toLowerCase())
        );

        if (availableTags.length === 0) {
            list.classList.remove('active');
            return;
        }

        list.innerHTML = availableTags.map((tag) => `
            <div class="tag-autocomplete-item" data-tag="${utils.escapeAttr(tag)}">
                <span class="tag-icon">#</span>
                <span class="tag-name">${utils.escapeHtml(tag)}</span>
            </div>
        `).join('');
        list.classList.add('active');

        list.querySelectorAll('.tag-autocomplete-item').forEach(el => {
            el.addEventListener('mousedown', (ev) => {
                ev.preventDefault();
                addTag(el.dataset.tag);
                tagsInput.value = '';
                list.classList.remove('active');
                tagsInput.focus();
            });
        });
    }

    tagsInput.addEventListener('input', function () {
        const text = this.value;
        if (text.includes(',')) {
            const parts = text.split(',');
            parts.slice(0, -1).forEach(p => addTag(p));
            this.value = parts[parts.length - 1];
            renderSuggestions(this.value);
            return;
        }
        renderSuggestions(text);
    });

    tagsInput.addEventListener('keydown', function (e) {
        const list = dom.tagAutocompleteList;
        const isListActive = list && list.classList.contains('active');

        if (isListActive && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            const items = list.querySelectorAll('.tag-autocomplete-item');
            let currentIndex = -1;
            items.forEach((el, idx) => {
                if (el.classList.contains('active')) currentIndex = idx;
            });
            let newIndex;
            if (e.key === 'ArrowDown') newIndex = Math.min(currentIndex + 1, items.length - 1);
            else newIndex = Math.max(currentIndex - 1, 0);

            items.forEach(el => el.classList.remove('active'));
            if (items[newIndex]) items[newIndex].classList.add('active');
            return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            const active = isListActive ? list.querySelector('.tag-autocomplete-item.active') : null;
            if (active) {
                addTag(active.dataset.tag);
            } else if (this.value.trim()) {
                addTag(this.value);
            }
            this.value = '';
            if (list) list.classList.remove('active');
            return;
        }

        if (e.key === ' ' && this.value.trim()) {
            if (isListActive && list.querySelector('.tag-autocomplete-item.active')) return;
            e.preventDefault();
            addTag(this.value);
            this.value = '';
            if (list) list.classList.remove('active');
            return;
        }

        if (e.key === 'Backspace' && this.value === '' && state.selectedTagsList.length > 0) {
            e.preventDefault();
            state.selectedTagsList.pop();
            renderSelectedTags();
            state.hasUnsavedChanges = true;
        }
    });

    tagsInput.addEventListener('blur', function () {
        const val = this.value.trim();
        if (val) {
            addTag(val);
            this.value = '';
        }
        setTimeout(() => {
            if (dom.tagAutocompleteList) dom.tagAutocompleteList.classList.remove('active');
        }, 200);
    });
}