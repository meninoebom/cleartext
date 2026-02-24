// Chapter 1: Substitution Ciphers
// Puzzles: Caesar encrypt, Caesar crack (frequency analysis), Vigenere encrypt, Vigenere crib crack

import { caesarEncrypt, caesarDecrypt, letterFrequency, ENGLISH_FREQ, vigenereEncrypt, vigenereDecrypt } from '../engine/crypto.js';
import { updateState, getState, unlockTool } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';
import { createAlphaRuler, createSubtractionTool } from '../components/alpha-tool.js';

export const meta = {
  num: 1,
  title: 'Substitution Ciphers',
  act: 'I',
  threat: 'Anyone can read your messages',
};

const PUZZLES = [
  {
    id: 'caesar-encrypt',
    title: 'The Caesar Cipher',
    narrative: `Your first message to an ally needs to be hidden from prying eyes. The simplest trick in the book: shift every letter by a fixed number. Julius Caesar used this 2,000 years ago.`,
    instructions: `Encrypt the message using a Caesar cipher with <strong>shift 3</strong>. Use the Alphabet Ruler to see how each letter maps, then drag the slider to apply the shift.`,
  },
  {
    id: 'caesar-crack',
    title: 'Breaking Caesar',
    narrative: `You've intercepted an enemy message. It's been Caesar-shifted, but you don't know by how much. Every language has a fingerprint — some letters appear far more often than others. In English, E is the most common letter.`,
    instructions: `Compare the frequency charts. Find the most common ciphertext letter, figure out what shift maps it to E, then use the Alphabet Ruler to verify and decrypt.`,
  },
  {
    id: 'vigenere',
    title: 'The Vigen\u00e8re Cipher',
    narrative: `Caesar was too easy to crack. What if instead of one shift, you used a different shift for each letter — determined by a keyword? The Vigen\u00e8re cipher, once called "le chiffre ind\u00e9chiffrable."`,
    instructions: `Keyword: <strong>LEMON</strong>. Each letter determines the shift (L=11, E=4, M=12, O=14, N=13). The table below shows each letter's shift. Use it to encrypt the message.`,
  },
  {
    id: 'vigenere-crack',
    title: 'Cracking Vigen\u00e8re with a Crib',
    narrative: `You've intercepted a Vigen\u00e8re-encrypted message. But you have intelligence: it starts with "ATTACK." If you know some plaintext, you can subtract it from the ciphertext to recover the key.`,
    instructions: `The Subtraction Tool computes cipher minus plain for each position. Look for a <strong>repeating pattern</strong> in the result — that's your keyword. Enter just the base keyword (the shortest repeating unit).`,
  },
];

// Messages used in puzzles
const CAESAR_PLAINTEXT = 'MEET AT THE BRIDGE AT DAWN';
const INTERCEPT_SHIFT = 7;
const INTERCEPT_PLAINTEXT = 'THE SUPPLY DROP IS AT THE OLD MILL';
const INTERCEPT_CIPHER = caesarEncrypt(INTERCEPT_PLAINTEXT, INTERCEPT_SHIFT);
const VIGENERE_PLAINTEXT = 'ATTACK AT FIRST LIGHT';
const VIGENERE_KEY = 'LEMON';
const VIGENERE_CIPHER = vigenereEncrypt(VIGENERE_PLAINTEXT, VIGENERE_KEY);

let currentPuzzle = 0;
let activeRuler = null;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Plaintext', 'The original, readable message before encryption.', 1);
  addTerm('Ciphertext', 'The encrypted, unreadable form of a message.', 1);
  addTerm('Caesar Cipher', 'A substitution cipher that shifts each letter by a fixed number of positions.', 1);

  renderNav();
  renderPuzzle();
}

function renderNav() {
  const el = document.getElementById('puzzle-controls');
  el.innerHTML = `
    <div class="puzzle-steps">
      ${PUZZLES.map((_, i) => `
        <div class="puzzle-step ${i === currentPuzzle ? 'active' : ''} ${i < currentPuzzle ? 'completed' : ''}">${i + 1}</div>
      `).join('')}
    </div>
  `;
}

function renderPuzzle() {
  const puzzle = PUZZLES[currentPuzzle];
  document.getElementById('chapter-title').textContent = `Chapter 1: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  if (activeRuler) { activeRuler.destroy(); activeRuler = null; }

  const ws = document.getElementById('workspace-area');
  switch (puzzle.id) {
    case 'caesar-encrypt': renderCaesarEncrypt(ws); break;
    case 'caesar-crack': renderCaesarCrack(ws); break;
    case 'vigenere': renderVigenere(ws); break;
    case 'vigenere-crack': renderVigenereCrack(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Caesar Encrypt ===
function renderCaesarEncrypt(ws) {
  ws.innerHTML = `
    <div id="ruler-mount"></div>
    <div class="workspace-section">
      <div class="io-panel">
        <div class="io-box">
          <span class="io-label">Plaintext</span>
          <div class="io-content">${CAESAR_PLAINTEXT}</div>
        </div>
        <div class="io-box">
          <span class="io-label">Ciphertext</span>
          <div class="io-content cipher-output" id="p1-cipher"></div>
        </div>
      </div>
      <div class="shift-slider">
        <span class="shift-label">Shift</span>
        <input type="range" id="p1-shift" min="0" max="25" value="0">
        <span class="shift-value" id="p1-shift-val">0</span>
      </div>
      <div id="p1-letters"></div>
      <button class="btn btn-primary" id="p1-check" disabled>Check Answer</button>
    </div>
  `;

  activeRuler = createAlphaRuler(document.getElementById('ruler-mount'));

  const slider = document.getElementById('p1-shift');
  const shiftVal = document.getElementById('p1-shift-val');
  const cipherEl = document.getElementById('p1-cipher');
  const checkBtn = document.getElementById('p1-check');
  const lettersEl = document.getElementById('p1-letters');

  function update() {
    const shift = parseInt(slider.value);
    shiftVal.textContent = shift;
    const encrypted = caesarEncrypt(CAESAR_PLAINTEXT, shift);
    cipherEl.textContent = encrypted;
    checkBtn.disabled = shift === 0;
    activeRuler.setShift(shift);

    // Animated letter cells — show plain → cipher mapping
    lettersEl.innerHTML = `<div class="letter-grid">${
      CAESAR_PLAINTEXT.split('').map((ch, i) => {
        if (ch === ' ') return '<div class="letter-cell space"></div>';
        const shifted = caesarEncrypt(ch, shift);
        const isShifted = shift > 0;
        return `<div class="letter-cell ${isShifted ? 'shifting' : ''}" style="transition-delay:${i * 25}ms">
          <span class="letter-plain">${ch}</span>
          <span class="letter-arrow">${shift > 0 ? '\u2192' : ''}</span>
          <span class="letter-shifted">${shifted}</span>
        </div>`;
      }).join('')
    }</div>`;
  }

  slider.addEventListener('input', update);
  update();

  checkBtn.addEventListener('click', () => {
    if (parseInt(slider.value) === 3) {
      feedback('success', 'Each letter shifted by 3. A\u2192D, B\u2192E, Z\u2192C. Caesar used this exact cipher.');
      showReflection('You just performed <strong>symmetric encryption</strong> \u2014 the same key (shift 3) encrypts and decrypts. But there are only 25 possible shifts to try...');
      setTimeout(() => advancePuzzle(), 800);
    } else {
      feedback('error', `The instructions say shift 3. Set the slider to 3.`);
    }
  });
}

// === Puzzle 2: Caesar Crack (Frequency Analysis) ===
function renderCaesarCrack(ws) {
  addTerm('Frequency Analysis', 'Breaking substitution ciphers by comparing letter frequencies to known language patterns.', 1);

  const cipherFreq = letterFrequency(INTERCEPT_CIPHER);
  const topCipherLetter = Object.entries(cipherFreq).sort((a, b) => b[1] - a[1])[0][0];

  ws.innerHTML = `
    <div id="ruler-mount"></div>
    <div class="workspace-section">
      <div class="io-box" style="margin-bottom:16px">
        <span class="io-label">Intercepted Ciphertext</span>
        <div class="io-content" style="color:var(--danger)">${INTERCEPT_CIPHER}</div>
      </div>
      <div class="freq-comparison">
        <div class="freq-col">
          <span class="io-label">English Frequency</span>
          <div class="freq-chart" id="p2-eng-freq"></div>
        </div>
        <div class="freq-col">
          <span class="io-label">Ciphertext Frequency</span>
          <div class="freq-chart" id="p2-cipher-freq"></div>
        </div>
      </div>
      <div class="hint-callout">
        Most common in ciphertext: <strong style="color:var(--danger)">${topCipherLetter}</strong>
        &nbsp;\u2014&nbsp; Most common in English: <strong style="color:var(--success)">E</strong>
        &nbsp;\u2014&nbsp; If ${topCipherLetter} = E, then shift = ?
      </div>
      <div class="shift-slider" style="margin-top:16px">
        <span class="shift-label">Shift guess</span>
        <input type="range" id="p2-shift" min="0" max="25" value="0">
        <span class="shift-value" id="p2-shift-val">0</span>
      </div>
      <div class="io-box" style="margin-top:12px">
        <span class="io-label">Decrypted preview</span>
        <div class="io-content" id="p2-preview" style="color:var(--text-secondary)"></div>
      </div>
      <button class="btn btn-primary" id="p2-check" style="margin-top:12px">Decrypt</button>
    </div>
  `;

  activeRuler = createAlphaRuler(document.getElementById('ruler-mount'));

  renderFreqChart('p2-eng-freq', ENGLISH_FREQ, 'var(--success)');
  renderFreqChart('p2-cipher-freq', cipherFreq, 'var(--danger)');

  const slider = document.getElementById('p2-shift');
  const shiftVal = document.getElementById('p2-shift-val');
  const preview = document.getElementById('p2-preview');

  function update() {
    const s = parseInt(slider.value);
    shiftVal.textContent = s;
    preview.textContent = caesarDecrypt(INTERCEPT_CIPHER, s);
    activeRuler.setShift(s);
  }

  slider.addEventListener('input', update);
  update();

  document.getElementById('p2-check').addEventListener('click', () => {
    if (parseInt(slider.value) === INTERCEPT_SHIFT) {
      feedback('success', `Shift ${INTERCEPT_SHIFT}! "${INTERCEPT_PLAINTEXT}"`);
      showReflection(`<strong>Frequency analysis</strong> broke it. The most common ciphertext letter (${topCipherLetter}) mapped to E, revealing the shift. With only 26 possibilities, Caesar ciphers offer almost no security.`);
      setTimeout(() => advancePuzzle(), 800);
    } else {
      feedback('error', 'Not readable English yet. Use the frequency chart and ruler to find the right shift.');
    }
  });
}

// === Puzzle 3: Vigenere Encrypt ===
function renderVigenere(ws) {
  addTerm('Vigen\u00e8re Cipher', 'A polyalphabetic cipher using a keyword to apply different shifts to each letter.', 1);
  addTerm('Key Space', 'The total number of possible keys for a cipher. Larger = harder to crack.', 1);

  const letters = VIGENERE_PLAINTEXT.replace(/[^A-Z]/g, '');
  const keyRepeated = Array.from(letters).map((_, i) => VIGENERE_KEY[i % VIGENERE_KEY.length]);
  const shifts = keyRepeated.map(k => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(k));
  const results = Array.from(letters).map((ch, i) => caesarEncrypt(ch, shifts[i]));

  ws.innerHTML = `
    <div id="ruler-mount"></div>
    <div class="workspace-section">
      <div class="io-panel">
        <div class="io-box">
          <span class="io-label">Plaintext</span>
          <div class="io-content">${VIGENERE_PLAINTEXT}</div>
        </div>
        <div class="io-box">
          <span class="io-label">Keyword</span>
          <div class="io-content" style="color:var(--warning)">${VIGENERE_KEY}</div>
        </div>
      </div>
      <div class="vig-table">
        <div class="vig-row">
          <span class="vig-label">Plain</span>
          ${Array.from(letters).map(ch => `<span class="vig-cell">${ch}</span>`).join('')}
        </div>
        <div class="vig-row">
          <span class="vig-label">Key</span>
          ${keyRepeated.map(k => `<span class="vig-cell vig-key">${k}</span>`).join('')}
        </div>
        <div class="vig-row">
          <span class="vig-label">+Shift</span>
          ${shifts.map(s => `<span class="vig-cell vig-shift">+${s}</span>`).join('')}
        </div>
        <div class="vig-row">
          <span class="vig-label">Result</span>
          ${results.map(r => `<span class="vig-cell vig-result">${r}</span>`).join('')}
        </div>
      </div>
      <div class="io-box" style="margin-top:16px">
        <span class="io-label">Your ciphertext (type it, or use the table)</span>
        <textarea class="io-input" id="p3-answer" placeholder="Type the encrypted message..." rows="2"></textarea>
      </div>
      <button class="btn btn-primary" id="p3-check" style="margin-top:8px">Check Encryption</button>
    </div>
  `;

  activeRuler = createAlphaRuler(document.getElementById('ruler-mount'));

  document.getElementById('p3-check').addEventListener('click', () => {
    const answer = document.getElementById('p3-answer').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
    const expected = VIGENERE_CIPHER.replace(/[^A-Z]/g, '');
    if (answer === expected) {
      feedback('success', 'Each letter gets its own shift from the keyword.');
      showReflection('Vigen\u00e8re uses <strong>multiple shift values</strong> cycling through a keyword. This defeats simple frequency analysis. For centuries, it was considered unbreakable.');
      setTimeout(() => advancePuzzle(), 800);
    } else {
      feedback('error', 'Not quite. Each plaintext letter shifts by the corresponding key letter\'s position (A=0, B=1, ... L=11). Use the ruler to check individual letters.');
    }
  });
}

// === Puzzle 4: Vigenere Crack with Crib ===
function renderVigenereCrack(ws) {
  addTerm('Crib', 'A known or guessed plaintext fragment used to help break a cipher.', 1);

  const crackPlain = 'ATTACK AT DAWN FROM THE NORTH';
  const crackKey = 'SPY';
  const crackCipher = vigenereEncrypt(crackPlain, crackKey);
  const crib = 'ATTACK';

  // Extract cipher letters that correspond to the crib (skip spaces in ciphertext)
  const cipherLettersOnly = crackCipher.replace(/[^A-Z]/g, '');
  const cribLetters = crib.split('');
  const cipherCribLetters = cipherLettersOnly.slice(0, cribLetters.length).split('');

  ws.innerHTML = `
    <div class="workspace-section">
      <div class="io-box" style="margin-bottom:16px">
        <span class="io-label">Intercepted Ciphertext</span>
        <div class="io-content" style="color:var(--danger)">${crackCipher}</div>
      </div>
      <div class="hint-callout" style="margin-bottom:16px">
        Known crib (first 6 letters): <strong style="color:var(--success)">${crib}</strong>
      </div>
      <div id="sub-tool-mount"></div>
      <div style="margin-top:16px">
        <div class="io-label" style="margin-bottom:8px">Deduced keyword (the repeating base pattern)</div>
        <div style="display:flex;gap:8px;align-items:center">
          <input type="text" class="io-input" id="p4-key" style="width:160px;font-size:16px;padding:8px 12px" placeholder="keyword...">
          <button class="btn btn-primary" id="p4-check">Crack It</button>
        </div>
      </div>
      <div class="io-box" style="margin-top:16px">
        <span class="io-label">Decrypted preview</span>
        <div class="io-content" id="p4-preview" style="color:var(--text-secondary)"></div>
      </div>
    </div>
  `;

  // Create the subtraction tool that shows the math
  createSubtractionTool(
    document.getElementById('sub-tool-mount'),
    cipherCribLetters,
    cribLetters
  );

  const keyInput = document.getElementById('p4-key');
  const preview = document.getElementById('p4-preview');

  keyInput.addEventListener('input', () => {
    const k = keyInput.value.trim().toUpperCase();
    if (k.length > 0) {
      preview.textContent = vigenereDecrypt(crackCipher, k);
    } else {
      preview.textContent = '';
    }
  });

  document.getElementById('p4-check').addEventListener('click', () => {
    const k = keyInput.value.trim().toUpperCase();
    // Accept both the base key and its repetitions
    if (k === crackKey || (k.length > crackKey.length && k === crackKey.repeat(Math.ceil(k.length / crackKey.length)).slice(0, k.length))) {
      const displayKey = crackKey;
      feedback('success', `The keyword is "${displayKey}"! The message: "${crackPlain}"`);
      showReflection(`You cracked Vigen\u00e8re using a <strong>known-plaintext attack</strong>. The subtraction revealed "${crackKey}" repeating — a 3-letter key cycling through the message. Modern ciphers are designed to resist this.`);
      unlockTool({ id: 'caesar', name: 'Caesar', description: 'Shift cipher (symmetric)' });
      unlockTool({ id: 'vigenere', name: 'Vigen\u00e8re', description: 'Keyword-based polyalphabetic cipher' });
      unlockTool({ id: 'freq-analysis', name: 'Freq Analysis', description: 'Analyze letter frequencies' });
      showChapterComplete();
    } else {
      // Give a more helpful hint
      const decrypted = vigenereDecrypt(crackCipher, k);
      const looksRight = decrypted.startsWith('ATTACK');
      if (looksRight) {
        feedback('error', `Close! "${k}" decrypts the start correctly, but look at the subtraction tool — what is the shortest repeating pattern?`);
      } else {
        feedback('error', 'Look at the key letters from the subtraction tool. Do you see a repeating pattern? Enter just the base pattern (the shortest unit that repeats).');
      }
    }
  });
}

// === Helpers ===
function renderFreqChart(containerId, freqData, color) {
  const container = document.getElementById(containerId);
  const maxFreq = Math.max(...Object.values(freqData), 0.001);
  container.innerHTML = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(ch => {
    const pct = (freqData[ch] / maxFreq) * 100;
    return `<div class="freq-bar-wrapper">
      <div class="freq-bar" style="height:${pct}%;background:${color}"></div>
      <span class="freq-label">${ch}</span>
    </div>`;
  }).join('');
}

function feedback(type, msg) {
  document.getElementById('feedback-area').innerHTML = `
    <div class="feedback-${type}">${type === 'success' ? '\u2713' : '\u2717'} ${msg}</div>
  `;
}

function showReflection(html) {
  document.getElementById('puzzle-instructions').innerHTML += `<div class="reflection-box fade-in">${html}</div>`;
}

function advancePuzzle() {
  currentPuzzle++;
  updateState({ currentPuzzle });
  if (currentPuzzle < PUZZLES.length) renderPuzzle();
}

function showChapterComplete() {
  document.getElementById('workspace-area').innerHTML = `
    <div class="chapter-complete-banner fade-in">
      <h2>Chapter 1 Complete</h2>
      <div class="lesson">
        <p>Simple substitution is breakable. Caesar falls to brute force (25 keys). Vigen\u00e8re falls to cribs and pattern analysis.</p>
        <p style="margin-top:12px"><strong>The lesson: key space matters.</strong> The security of any cipher depends on how many keys an attacker must try.</p>
      </div>
      <button class="btn btn-primary" id="ch1-next" style="margin-top:24px">Continue to Chapter 2 \u2192</button>
    </div>
  `;
  document.getElementById('ch1-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 2 }));
  });
}
