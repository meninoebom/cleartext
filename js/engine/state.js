// Game state management — single source of truth
// Persists to localStorage so progress survives page reloads

const STORAGE_KEY = 'cleartext-save';

const defaultState = {
  currentChapter: 1,
  currentPuzzle: 0,
  chaptersCompleted: [],
  toolsUnlocked: [],
  keysOwned: [],
  glossary: [],
};

let state = loadState();

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return { ...defaultState, ...JSON.parse(saved) };
  } catch (e) { /* corrupt save, start fresh */ }
  return { ...defaultState };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getState() {
  return state;
}

export function updateState(patch) {
  Object.assign(state, patch);
  saveState();
}

export function completeChapter(chapterNum) {
  if (!state.chaptersCompleted.includes(chapterNum)) {
    state.chaptersCompleted.push(chapterNum);
  }
  state.currentPuzzle = 0;
  saveState();
}

export function unlockTool(toolId) {
  if (!state.toolsUnlocked.includes(toolId)) {
    state.toolsUnlocked.push(toolId);
    saveState();
  }
}

export function addKey(key) {
  state.keysOwned.push(key);
  saveState();
}

export function addGlossaryTerm(term) {
  if (!state.glossary.find(g => g.term === term.term)) {
    state.glossary.push(term);
    saveState();
  }
}

export function resetState() {
  state = { ...defaultState };
  saveState();
}
