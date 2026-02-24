// Interactive Alphabet Ruler / Shift Tool
// A persistent, draggable tool that helps players reason about letter shifts

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function createAlphaRuler(container, { mode = 'shift', onShiftChange = null } = {}) {
  const el = document.createElement('div');
  el.className = 'alpha-ruler';

  let currentShift = 0;

  function render() {
    el.innerHTML = `
      <div class="alpha-ruler-header">
        <span class="alpha-ruler-title">Alphabet Ruler</span>
        <div class="alpha-ruler-controls">
          <button class="alpha-ruler-btn" data-dir="-1">&larr;</button>
          <span class="alpha-ruler-shift-label">Shift: <strong>${currentShift}</strong></span>
          <button class="alpha-ruler-btn" data-dir="1">&rarr;</button>
        </div>
      </div>
      <div class="alpha-ruler-rows">
        <div class="alpha-ruler-row alpha-ruler-row-plain">
          ${ALPHA.split('').map(ch => `<span class="alpha-ruler-cell">${ch}</span>`).join('')}
        </div>
        <div class="alpha-ruler-arrows">
          ${ALPHA.split('').map(() => `<span class="alpha-ruler-arrow">${currentShift > 0 ? '\u2193' : '\u00b7'}</span>`).join('')}
        </div>
        <div class="alpha-ruler-row alpha-ruler-row-cipher">
          ${ALPHA.split('').map((_, i) =>
            `<span class="alpha-ruler-cell alpha-ruler-cell-shifted">${ALPHA[(i + currentShift) % 26]}</span>`
          ).join('')}
        </div>
      </div>
      <div class="alpha-ruler-lookup">
        <input type="text" class="alpha-ruler-input" placeholder="Type a letter to look up..." maxlength="1">
        <span class="alpha-ruler-result" id="ruler-result"></span>
      </div>
    `;

    el.querySelectorAll('[data-dir]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentShift = ((currentShift + parseInt(btn.dataset.dir)) % 26 + 26) % 26;
        render();
        if (onShiftChange) onShiftChange(currentShift);
      });
    });

    const input = el.querySelector('.alpha-ruler-input');
    const result = el.querySelector('#ruler-result');
    input.addEventListener('input', () => {
      const ch = input.value.toUpperCase();
      const idx = ALPHA.indexOf(ch);
      if (idx !== -1) {
        const shifted = ALPHA[(idx + currentShift) % 26];
        const reversed = ALPHA[(idx - currentShift + 26) % 26];
        result.innerHTML = `${ch} <span style="color:var(--text-muted)">\u2192 +${currentShift} \u2192</span> <strong style="color:var(--accent)">${shifted}</strong> <span style="color:var(--text-muted);margin-left:12px">|</span> <span style="color:var(--text-muted);margin-left:12px">${ch} \u2192 -${currentShift} \u2192</span> <strong style="color:var(--success)">${reversed}</strong>`;
      } else {
        result.innerHTML = '';
      }
    });
  }

  render();
  container.appendChild(el);

  return {
    setShift(s) { currentShift = ((s % 26) + 26) % 26; render(); },
    getShift() { return currentShift; },
    destroy() { el.remove(); },
  };
}

// Subtraction tool for Vigenere crib cracking
export function createSubtractionTool(container, cipherLetters, plainLetters) {
  const el = document.createElement('div');
  el.className = 'subtraction-tool';

  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  const results = cipherLetters.map((c, i) => {
    const ci = ALPHA.indexOf(c);
    const pi = ALPHA.indexOf(plainLetters[i]);
    return ALPHA[(ci - pi + 26) % 26];
  });

  el.innerHTML = `
    <div class="subtraction-tool-header">Subtraction Tool</div>
    <div class="subtraction-tool-grid">
      <div class="subtraction-tool-row">
        <span class="subtraction-tool-label">Cipher:</span>
        ${cipherLetters.map(c => `<span class="subtraction-tool-cell cipher-cell">${c}</span>`).join('')}
      </div>
      <div class="subtraction-tool-row">
        <span class="subtraction-tool-label">Plain:</span>
        ${plainLetters.map(p => `<span class="subtraction-tool-cell plain-cell">${p}</span>`).join('')}
      </div>
      <div class="subtraction-tool-row">
        <span class="subtraction-tool-label">Minus:</span>
        ${cipherLetters.map((c, i) => {
          const ci = ALPHA.indexOf(c);
          const pi = ALPHA.indexOf(plainLetters[i]);
          return `<span class="subtraction-tool-cell minus-cell">${ci}-${pi}=${((ci - pi + 26) % 26)}</span>`;
        }).join('')}
      </div>
      <div class="subtraction-tool-row">
        <span class="subtraction-tool-label">Key:</span>
        ${results.map(r => `<span class="subtraction-tool-cell key-cell">${r}</span>`).join('')}
      </div>
    </div>
    <div class="subtraction-tool-result">
      Key letters: <strong>${results.join('')}</strong>
      ${results.length >= 4 ? `<span class="subtraction-tool-hint">\u2014 Look for a repeating pattern!</span>` : ''}
    </div>
  `;

  container.appendChild(el);
  return { results: results.join(''), destroy() { el.remove(); } };
}
