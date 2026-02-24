import { getState } from '../engine/state.js';

const keyringItems = document.getElementById('keyring-items');
const toolItems = document.getElementById('tool-items');

export function render() {
  const { toolsUnlocked, keysOwned } = getState();

  toolItems.innerHTML = toolsUnlocked.map(t => `
    <span class="tool-badge" data-tool="${t.id}" title="${t.description}">
      ${t.name}
    </span>
  `).join('') || '<span style="color:var(--text-muted);font-size:12px">No tools yet</span>';

  keyringItems.innerHTML = keysOwned.map(k => `
    <span class="key-badge" data-key="${k.id}" title="${k.description}">
      ${k.name}
    </span>
  `).join('') || '<span style="color:var(--text-muted);font-size:12px">No keys yet</span>';
}
