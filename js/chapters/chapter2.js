// Chapter 2: The Key Exchange Problem (Diffie-Hellman)

import { dhDemo, modPow } from '../engine/crypto.js';
import { updateState, getState, unlockTool } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 2,
  title: 'Key Exchange',
  act: 'I',
  threat: 'How do you agree on a key with someone far away?',
};

const PUZZLES = [
  {
    id: 'color-mixing',
    title: 'The Color Mixing Metaphor',
    narrative: `You and your ally are in different cities. You need to agree on a shared secret color — but everything you send travels through a public channel that the adversary can see. Sounds impossible? Diffie and Hellman found a way.`,
    instructions: `Pick a secret color. Your ally picks a different one. You'll exchange <em>mixed</em> colors publicly. Watch how you both arrive at the same shared secret — without the eavesdropper being able to figure it out.`,
  },
  {
    id: 'dh-numbers',
    title: 'Diffie-Hellman with Numbers',
    narrative: `The color metaphor maps to real math. Instead of mixing paint, you use <strong>modular exponentiation</strong>: raising a number to a power, then taking the remainder. The key insight: (g<sup>a</sup>)<sup>b</sup> mod p = (g<sup>b</sup>)<sup>a</sup> mod p.`,
    instructions: `Using p = 23 and g = 5, pick a secret number (your private value). Compute your public value, exchange, and derive the shared secret.`,
  },
  {
    id: 'eavesdrop',
    title: 'The Eavesdropper Fails',
    narrative: `The adversary saw everything exchanged on the public channel: p, g, your public value, and your ally's public value. Can they compute the shared secret?`,
    instructions: `Play as the eavesdropper. Try to figure out the shared secret from only the public values.`,
  },
];

let currentPuzzle = 0;

// Color mixing simulation
const PUBLIC_BASE = '#FFD700'; // gold — the shared public color
const COLORS = {
  red:    { hex: '#FF4444', name: 'Red' },
  blue:   { hex: '#4488FF', name: 'Blue' },
  green:  { hex: '#44DD44', name: 'Green' },
  purple: { hex: '#AA44FF', name: 'Purple' },
};

function mixColors(hex1, hex2) {
  const r1 = parseInt(hex1.slice(1, 3), 16);
  const g1 = parseInt(hex1.slice(3, 5), 16);
  const b1 = parseInt(hex1.slice(5, 7), 16);
  const r2 = parseInt(hex2.slice(1, 3), 16);
  const g2 = parseInt(hex2.slice(3, 5), 16);
  const b2 = parseInt(hex2.slice(5, 7), 16);
  const r = Math.round((r1 + r2) / 2).toString(16).padStart(2, '0');
  const g = Math.round((g1 + g2) / 2).toString(16).padStart(2, '0');
  const b = Math.round((b1 + b2) / 2).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Key Exchange', 'A method for two parties to agree on a shared secret over a public channel, without an eavesdropper being able to determine it.', 2);
  addTerm('Diffie-Hellman', 'The first published key exchange protocol. Uses modular exponentiation to create a shared secret from publicly exchanged values.', 2);

  renderNav();
  renderPuzzle();
}

function renderNav() {
  document.getElementById('puzzle-controls').innerHTML = `
    <div class="puzzle-steps">
      ${PUZZLES.map((_, i) => `
        <div class="puzzle-step ${i === currentPuzzle ? 'active' : ''} ${i < currentPuzzle ? 'completed' : ''}">${i + 1}</div>
      `).join('')}
    </div>
  `;
}

function renderPuzzle() {
  const puzzle = PUZZLES[currentPuzzle];
  document.getElementById('chapter-title').textContent = `Chapter 2: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');
  switch (puzzle.id) {
    case 'color-mixing': renderColorMixing(ws); break;
    case 'dh-numbers': renderDHNumbers(ws); break;
    case 'eavesdrop': renderEavesdrop(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Color Mixing ===
function renderColorMixing(ws) {
  ws.innerHTML = `
    <div style="text-align:center;margin-bottom:24px">
      <div class="io-label" style="margin-bottom:8px">Public base color (everyone knows this)</div>
      <div class="color-swatch" style="background:${PUBLIC_BASE};margin:0 auto;border-color:var(--warning)"></div>
    </div>
    <div style="margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Pick YOUR secret color:</div>
      <div style="display:flex;gap:12px;justify-content:center" id="color-picker">
        ${Object.entries(COLORS).map(([id, c]) =>
          `<button class="btn" data-color="${id}" style="border-color:${c.hex};color:${c.hex}">${c.name}</button>`
        ).join('')}
      </div>
    </div>
    <div id="color-demo" style="margin-top:24px"></div>
  `;

  const allySecret = COLORS.blue;

  document.querySelectorAll('#color-picker button').forEach(btn => {
    btn.addEventListener('click', () => {
      const yourColor = COLORS[btn.dataset.color];
      const yourMix = mixColors(PUBLIC_BASE, yourColor.hex);
      const allyMix = mixColors(PUBLIC_BASE, allySecret.hex);
      const yourShared = mixColors(allyMix, yourColor.hex);
      const allyShared = mixColors(yourMix, allySecret.hex);

      document.getElementById('color-demo').innerHTML = `
        <div class="fade-in" style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
          <div style="text-align:center">
            <div class="io-label">You</div>
            <div style="margin:8px 0">
              <div style="font-size:13px;color:var(--text-muted)">Your secret</div>
              <div class="color-swatch" style="background:${yourColor.hex};margin:4px auto"></div>
            </div>
            <div style="margin:8px 0">
              <div style="font-size:13px;color:var(--text-muted)">Your public mix (base + secret)</div>
              <div class="color-swatch" style="background:${yourMix};margin:4px auto"></div>
            </div>
            <div style="margin:8px 0">
              <div style="font-size:13px;color:var(--text-muted)">+ Ally's public mix + your secret =</div>
              <div class="color-swatch" style="background:${yourShared};margin:4px auto;border-color:var(--success);border-width:3px"></div>
            </div>
          </div>
          <div style="text-align:center">
            <div class="io-label">Ally</div>
            <div style="margin:8px 0">
              <div style="font-size:13px;color:var(--text-muted)">Ally's secret</div>
              <div class="color-swatch" style="background:${allySecret.hex};margin:4px auto"></div>
            </div>
            <div style="margin:8px 0">
              <div style="font-size:13px;color:var(--text-muted)">Ally's public mix (base + secret)</div>
              <div class="color-swatch" style="background:${allyMix};margin:4px auto"></div>
            </div>
            <div style="margin:8px 0">
              <div style="font-size:13px;color:var(--text-muted)">+ Your public mix + ally's secret =</div>
              <div class="color-swatch" style="background:${allyShared};margin:4px auto;border-color:var(--success);border-width:3px"></div>
            </div>
          </div>
        </div>
        <div style="text-align:center;margin-top:16px">
          <div style="color:var(--success);font-family:var(--font-mono);font-size:14px">\u2713 Both arrived at the same shared color!</div>
          <div style="color:var(--text-muted);font-size:13px;margin-top:4px">The eavesdropper sees both public mixes but can't extract the secrets to derive the shared color.</div>
          <button class="btn btn-success" id="color-next" style="margin-top:16px">Now with real numbers \u2192</button>
        </div>
      `;

      document.getElementById('color-next').addEventListener('click', () => advancePuzzle());
    });
  });
}

// === Puzzle 2: DH with Numbers ===
function renderDHNumbers(ws) {
  const p = 23, g = 5;
  const allyPrivate = 6;  // ally's secret
  const allyPublic = modPow(g, allyPrivate, p); // 5^6 mod 23 = 8

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Public parameters</span>
        <div class="io-content">p = ${p} (prime), g = ${g} (generator)</div>
      </div>
    </div>
    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 1: Pick your secret number (1-22)</div>
      <input type="number" class="number-input" id="dh-secret" min="1" max="22" value="" placeholder="?">
    </div>
    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 2: Compute your public value = g<sup>secret</sup> mod p = ${g}<sup>?</sup> mod ${p}</div>
      <input type="number" class="number-input" id="dh-public" placeholder="?">
      <button class="btn" id="dh-calc" style="margin-left:8px">Calculate</button>
    </div>
    <div id="dh-exchange" style="margin-top:16px"></div>
  `;

  document.getElementById('dh-calc').addEventListener('click', () => {
    const secret = parseInt(document.getElementById('dh-secret').value);
    const answer = parseInt(document.getElementById('dh-public').value);
    if (!secret || secret < 1 || secret > 22) {
      feedback('error', 'Pick a secret number between 1 and 22.');
      return;
    }
    const expected = modPow(g, secret, p);
    if (answer !== expected) {
      feedback('error', `Not quite. ${g}^${secret} mod ${p} = ${expected}. Try ${expected}.`);
      return;
    }

    feedback('success', `Your public value is ${expected}.`);

    const yourShared = modPow(allyPublic, secret, p);
    const allyShared = modPow(expected, allyPrivate, p);

    document.getElementById('dh-exchange').innerHTML = `
      <div class="fade-in">
        <div class="io-panel">
          <div class="io-box">
            <span class="io-label">Your public value (sent openly)</span>
            <div class="io-content" style="color:var(--accent)">${expected}</div>
          </div>
          <div class="io-box">
            <span class="io-label">Ally's public value (sent openly)</span>
            <div class="io-content" style="color:var(--orange)">${allyPublic}</div>
          </div>
        </div>
        <div style="margin:16px 0">
          <div class="io-label" style="margin-bottom:8px">Step 3: Compute shared secret = ally's_public<sup>your_secret</sup> mod p = ${allyPublic}<sup>${secret}</sup> mod ${p}</div>
          <input type="number" class="number-input" id="dh-shared" placeholder="?">
          <button class="btn btn-primary" id="dh-verify" style="margin-left:8px">Verify</button>
        </div>
        <div id="dh-result"></div>
      </div>
    `;

    document.getElementById('dh-verify').addEventListener('click', () => {
      const sharedAnswer = parseInt(document.getElementById('dh-shared').value);
      if (sharedAnswer === yourShared) {
        document.getElementById('dh-result').innerHTML = `
          <div class="fade-in" style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
            <div style="color:var(--success);font-size:16px;margin-bottom:8px">\u2713 Shared secret: ${yourShared}</div>
            <div style="font-family:var(--font-mono);font-size:13px;color:var(--text-secondary)">
              <div>You computed: ${allyPublic}<sup>${secret}</sup> mod ${p} = ${yourShared}</div>
              <div>Ally computed: ${expected}<sup>${allyPrivate}</sup> mod ${p} = ${allyShared}</div>
              <div style="margin-top:4px;color:var(--success)">Both got ${yourShared} \u2014 without ever sharing it directly!</div>
            </div>
          </div>
          <button class="btn btn-success" id="dh-next" style="margin-top:16px">Now let's try as the eavesdropper \u2192</button>
        `;
        document.getElementById('dh-next').addEventListener('click', () => advancePuzzle());
      } else {
        feedback('error', `Not quite. ${allyPublic}^${secret} mod ${p} = ${yourShared}.`);
      }
    });
  });
}

// === Puzzle 3: Eavesdropper ===
function renderEavesdrop(ws) {
  addTerm('Discrete Logarithm', 'The problem of finding the exponent given the base and result in modular arithmetic. This is computationally hard for large numbers, which is what makes Diffie-Hellman secure.', 2);

  const p = 23, g = 5;
  const aPriv = 4, bPriv = 6;
  const aPub = modPow(g, aPriv, p);
  const bPub = modPow(g, bPriv, p);
  const shared = modPow(bPub, aPriv, p);

  ws.innerHTML = `
    <div style="padding:16px;background:rgba(248,81,73,0.1);border:1px solid rgba(248,81,73,0.3);border-radius:var(--radius);margin-bottom:16px">
      <div style="color:var(--danger);font-weight:600;margin-bottom:8px">You are the eavesdropper. You saw:</div>
      <div style="font-family:var(--font-mono);font-size:14px">
        <div>p = ${p}, g = ${g}</div>
        <div>Alice's public value: ${aPub}</div>
        <div>Bob's public value: ${bPub}</div>
      </div>
    </div>
    <div style="margin:16px 0">
      <div style="color:var(--text-secondary);margin-bottom:8px">To find the shared secret, you'd need to solve: ${g}<sup>?</sup> mod ${p} = ${aPub}</div>
      <div style="color:var(--text-secondary);margin-bottom:12px">This is the <strong>discrete logarithm problem</strong>. With small numbers you can brute force it. Try:</div>
      <div style="display:flex;gap:8px;align-items:center">
        <span style="font-size:13px">Alice's secret is:</span>
        <input type="number" class="number-input" id="eav-guess" min="1" max="22" placeholder="?">
        <button class="btn" id="eav-try">Try</button>
      </div>
      <div id="eav-attempts" style="margin-top:8px;font-family:var(--font-mono);font-size:12px"></div>
    </div>
    <div id="eav-result"></div>
  `;

  let attempts = 0;
  const attemptsEl = document.getElementById('eav-attempts');

  document.getElementById('eav-try').addEventListener('click', () => {
    const guess = parseInt(document.getElementById('eav-guess').value);
    if (!guess) return;
    attempts++;
    const pub = modPow(g, guess, p);
    const match = pub === aPub;

    attemptsEl.innerHTML += `<div style="color:${match ? 'var(--success)' : 'var(--text-muted)'}">
      Attempt ${attempts}: ${g}^${guess} mod ${p} = ${pub} ${match ? '\u2713 MATCH!' : '\u2717'}
    </div>`;

    if (match) {
      const derivedShared = modPow(bPub, guess, p);
      document.getElementById('eav-result').innerHTML = `
        <div class="fade-in" style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-top:16px">
          <div style="color:var(--warning)">You found it after ${attempts} attempt${attempts > 1 ? 's' : ''}! Alice's secret = ${guess}</div>
          <div style="margin-top:8px">Shared secret = ${bPub}<sup>${guess}</sup> mod ${p} = ${derivedShared}</div>
          <div class="reflection-box" style="margin-top:12px">
            With p = ${p}, brute force only needs 22 guesses max. But real Diffie-Hellman uses primes with <strong>hundreds of digits</strong>. Brute-forcing a 2048-bit prime would take longer than the age of the universe. <strong>The math scales; brute force doesn't.</strong>
          </div>
          <button class="btn btn-success" id="eav-done" style="margin-top:16px">\u2713 You can agree on a secret in public \u2192</button>
        </div>
      `;

      document.getElementById('eav-done').addEventListener('click', () => {
        unlockTool({ id: 'dh', name: 'Diffie-Hellman', description: 'Key exchange over a public channel' });
        showChapterComplete();
      });
    }
  });
}

function feedback(type, msg) {
  document.getElementById('feedback-area').innerHTML = `<div class="feedback-${type}">${type === 'success' ? '\u2713' : '\u2717'} ${msg}</div>`;
}

function advancePuzzle() {
  currentPuzzle++;
  updateState({ currentPuzzle });
  if (currentPuzzle < PUZZLES.length) renderPuzzle();
}

function showChapterComplete() {
  document.getElementById('workspace-area').innerHTML = `
    <div class="chapter-complete-banner fade-in">
      <h2>\u2713 Chapter 2 Complete</h2>
      <div class="lesson">
        <p>You can agree on a secret in public. This is the magic trick that enables everything.</p>
        <p style="margin-top:12px">Diffie-Hellman solved a problem people thought was impossible. But before we build on it, there's a common confusion to clear up: <strong>encoding is not encryption</strong>.</p>
      </div>
      <button class="btn btn-primary" id="ch2-next" style="margin-top:24px">Continue to Chapter 3 \u2192</button>
    </div>
  `;
  document.getElementById('ch2-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 3 }));
  });
}
