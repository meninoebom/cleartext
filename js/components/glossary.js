import { getState, addGlossaryTerm } from '../engine/state.js';

const panel = document.getElementById('glossary-panel');
const entries = document.getElementById('glossary-entries');
const toggleBtn = document.getElementById('glossary-toggle');
const closeBtn = document.getElementById('glossary-close');

toggleBtn.addEventListener('click', () => panel.classList.toggle('hidden'));
closeBtn.addEventListener('click', () => panel.classList.add('hidden'));

export function addTerm(term, definition, chapter) {
  addGlossaryTerm({ term, definition, chapter });
  render();
}

export function render() {
  const terms = getState().glossary;
  entries.innerHTML = terms.map(t => `
    <div class="glossary-entry">
      <h3>${t.term}</h3>
      <p>${t.definition}</p>
      <div class="glossary-chapter">Chapter ${t.chapter}</div>
    </div>
  `).join('');
}
