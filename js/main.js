// Main controller — wires up navigation, chapter loading, pane resizing

import { getState, updateState, completeChapter } from './engine/state.js';
import { chapterMeta, registerChapter, getChapter } from './engine/chapters.js';
import { render as renderGlossary } from './components/glossary.js';
import { render as renderToolkit } from './components/toolkit.js';

// Register available chapters
import * as ch1 from './chapters/chapter1.js';
import * as ch2 from './chapters/chapter2.js';
import * as ch3 from './chapters/chapter3.js';
import * as ch4 from './chapters/chapter4.js';
import * as ch5 from './chapters/chapter5.js';
import * as ch6 from './chapters/chapter6.js';
import * as ch7 from './chapters/chapter7.js';
import * as ch8 from './chapters/chapter8.js';
import * as ch9 from './chapters/chapter9.js';
import * as ch10 from './chapters/chapter10.js';
import * as ch11 from './chapters/chapter11.js';

registerChapter(1, ch1);
registerChapter(2, ch2);
registerChapter(3, ch3);
registerChapter(4, ch4);
registerChapter(5, ch5);
registerChapter(6, ch6);
registerChapter(7, ch7);
registerChapter(8, ch8);
registerChapter(9, ch9);
registerChapter(10, ch10);
registerChapter(11, ch11);

// Available chapters (those with implementations)
const AVAILABLE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

// === Chapter Navigation ===
const nav = document.getElementById('chapter-nav');

function renderNav() {
  const state = getState();
  nav.innerHTML = chapterMeta.map(ch => {
    const available = AVAILABLE.includes(ch.num);
    const completed = state.chaptersCompleted.includes(ch.num);
    const active = state.currentChapter === ch.num;
    const locked = !available;

    let cls = '';
    if (active) cls = 'active';
    else if (completed) cls = 'completed';
    else if (locked) cls = 'locked';

    return `<button data-ch="${ch.num}" class="${cls}" ${locked ? 'disabled' : ''}>
      ${ch.num}. ${ch.title}
    </button>`;
  }).join('');

  nav.querySelectorAll('button[data-ch]').forEach(btn => {
    btn.addEventListener('click', () => {
      const num = parseInt(btn.dataset.ch);
      if (AVAILABLE.includes(num)) navigateTo(num);
    });
  });
}

function navigateTo(chapterNum) {
  updateState({ currentChapter: chapterNum, currentPuzzle: 0 });
  const mod = getChapter(chapterNum);
  if (mod) {
    mod.load();
    renderNav();
    renderToolkit();
    renderGlossary();
  }
}

// Listen for chapter-navigate events from chapters
window.addEventListener('chapter-navigate', (e) => {
  const num = e.detail;
  // Complete current chapter
  completeChapter(getState().currentChapter);
  navigateTo(num);
});

// === Pane Resizer ===
const divider = document.getElementById('pane-divider');
const narrativePane = document.getElementById('narrative-pane');

let isResizing = false;

divider.addEventListener('mousedown', (e) => {
  isResizing = true;
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';
  e.preventDefault();
});

document.addEventListener('mousemove', (e) => {
  if (!isResizing) return;
  const workbench = document.getElementById('workbench');
  const rect = workbench.getBoundingClientRect();
  const pct = ((e.clientX - rect.left) / rect.width) * 100;
  const clamped = Math.max(20, Math.min(60, pct));
  narrativePane.style.width = clamped + '%';
});

document.addEventListener('mouseup', () => {
  isResizing = false;
  document.body.style.cursor = '';
  document.body.style.userSelect = '';
});

// === Init ===
function init() {
  const state = getState();

  // Default to chapter 1 if current isn't available
  let startChapter = state.currentChapter;
  if (!AVAILABLE.includes(startChapter)) startChapter = 1;

  renderNav();
  renderToolkit();
  renderGlossary();
  navigateTo(startChapter);
}

init();
