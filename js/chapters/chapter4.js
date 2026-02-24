// Chapter 4: Hashing & Integrity
// Puzzles: hash & verify, tamper detection, collision resistance, password cracking + salting

import { sha256 } from '../engine/crypto.js';
import { updateState, getState, unlockTool } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 4,
  title: 'Hashing & Integrity',
  act: 'I',
  threat: 'Someone changed the message in transit',
};

const PUZZLES = [
  {
    id: 'hash-verify',
    title: 'Hash & Verify',
    narrative: `You need to send a message to your ally across an untrusted channel. Anyone along the way could change a word. A hash function takes any input and produces a fixed-length "fingerprint." Even a tiny change in the input completely changes the hash.`,
    instructions: `Hash the message, then send both the message and its hash. Your ally will verify the hash matches.`,
  },
  {
    id: 'tamper-detect',
    title: 'Tamper Detection',
    narrative: `An adversary intercepted your message and changed one word. Your ally received a different message than you sent. But they also received your original hash. Let's see if the hash catches the tampering.`,
    instructions: `The original and tampered messages are shown below. Hash both and compare. Does the hash detect the change?`,
  },
  {
    id: 'password-crack',
    title: 'Cracking Password Hashes',
    narrative: `Servers don't store your password \u2014 they store its hash. When you log in, they hash your input and compare. But if an attacker steals the hash database, they can hash common passwords and look for matches. This is a <em>rainbow table</em> attack.`,
    instructions: `Match each password hash to its plaintext password from the common passwords list. Then see how salting defeats this attack.`,
  },
];

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Hash Function', 'A one-way function that maps any input to a fixed-length output (digest). Even a tiny change in input produces a completely different hash.', 4);
  addTerm('SHA-256', 'A cryptographic hash function producing a 256-bit (64 hex character) digest. Widely used for integrity verification.', 4);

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
  document.getElementById('chapter-title').textContent = `Chapter 4: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'hash-verify': renderHashVerify(ws); break;
    case 'tamper-detect': renderTamperDetect(ws); break;
    case 'password-crack': renderPasswordCrack(ws); break;
  }

  renderNav();
}

// === Puzzle 1: Hash & Verify ===
function renderHashVerify(ws) {
  const msg = 'SUPPLY DROP COORDINATES: 48.8566 N, 2.3522 E';

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Message</span>
        <div class="io-content">${msg}</div>
      </div>
    </div>
    <div style="margin:16px 0;text-align:center">
      <button class="btn btn-primary" id="h1-hash">Hash this message (SHA-256)</button>
    </div>
    <div class="io-box" style="margin-top:12px">
      <span class="io-label">SHA-256 Hash</span>
      <div class="hash-display" id="h1-result" style="min-height:40px;color:var(--text-muted)">Click to compute...</div>
    </div>
    <div id="h1-live" style="margin-top:16px"></div>
  `;

  let hashed = false;

  document.getElementById('h1-hash').addEventListener('click', async () => {
    const hash = await sha256(msg);
    const display = document.getElementById('h1-result');

    // Animate hash appearing character by character
    display.innerHTML = '';
    display.style.color = 'var(--accent)';
    for (let i = 0; i < hash.length; i++) {
      await new Promise(r => setTimeout(r, 15));
      display.innerHTML += `<span class="hash-char">${hash[i]}</span>`;
    }

    if (!hashed) {
      hashed = true;
      // Show live typing demo
      document.getElementById('h1-live').innerHTML = `
        <div style="margin-top:16px;padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
          <div class="io-label" style="margin-bottom:8px">Try it: type anything and watch the hash change</div>
          <textarea class="io-input" id="h1-input" rows="2" placeholder="Type something...">${msg}</textarea>
          <div class="hash-display" id="h1-live-hash" style="margin-top:8px"></div>
          <button class="btn btn-success" id="h1-next" style="margin-top:12px">Got it \u2014 hashes are fingerprints \u2192</button>
        </div>
      `;

      const input = document.getElementById('h1-input');
      const liveHash = document.getElementById('h1-live-hash');

      async function updateLive() {
        const h = await sha256(input.value);
        liveHash.innerHTML = h.split('').map((ch, i) => {
          const origCh = hash[i];
          const changed = ch !== origCh;
          return `<span class="hash-char ${changed ? 'avalanche' : ''}">${ch}</span>`;
        }).join('');
      }

      input.addEventListener('input', updateLive);
      updateLive();

      document.getElementById('h1-next').addEventListener('click', () => {
        feedback('success', 'A hash is a one-way fingerprint. Any change, no matter how small, completely changes the output.');
        showReflection('This property is called the <strong>avalanche effect</strong>: flipping one bit of input changes roughly half the output bits. This makes hashes useful for detecting tampering \u2014 you can\'t make a "small" change that preserves the hash.');
        advancePuzzle();
      });
    }
  });
}

// === Puzzle 2: Tamper Detection ===
function renderTamperDetect(ws) {
  const original = 'SEND 100 UNITS TO SECTOR 7';
  const tampered = 'SEND 900 UNITS TO SECTOR 7';

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Original Message</span>
        <div class="io-content" style="color:var(--success)">${original}</div>
      </div>
      <div class="io-box">
        <span class="io-label">Tampered Message</span>
        <div class="io-content" style="color:var(--danger)">${tampered}</div>
      </div>
    </div>
    <div style="text-align:center;margin:16px 0">
      <button class="btn btn-primary" id="h2-compare">Compare Hashes</button>
    </div>
    <div id="h2-results"></div>
  `;

  document.getElementById('h2-compare').addEventListener('click', async () => {
    const hashOrig = await sha256(original);
    const hashTampered = await sha256(tampered);

    const results = document.getElementById('h2-results');
    results.innerHTML = `
      <div class="io-box" style="margin-bottom:12px">
        <span class="io-label" style="color:var(--success)">Original Hash</span>
        <div class="hash-display" style="font-size:12px">${hashOrig}</div>
      </div>
      <div class="io-box" style="margin-bottom:12px">
        <span class="io-label" style="color:var(--danger)">Tampered Hash</span>
        <div class="hash-display" style="font-size:12px">${hashTampered.split('').map((ch, i) => {
          const diff = ch !== hashOrig[i];
          return `<span class="hash-char ${diff ? 'avalanche' : ''}">${ch}</span>`;
        }).join('')}</div>
      </div>
      <div style="text-align:center;margin:16px 0;font-family:var(--font-mono)">
        <span style="color:var(--danger);font-size:16px">MISMATCH \u2014 Tampering detected!</span>
      </div>
      <div style="margin-top:12px;padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);font-size:13px;color:var(--text-secondary)">
        Changed only "100" \u2192 "900" (one character different), but <strong>${hashOrig.split('').filter((ch, i) => ch !== hashTampered[i]).length} of 64</strong> hex characters changed.
      </div>
      <button class="btn btn-success" id="h2-next" style="margin-top:16px">\u2713 Tamper detected. Next \u2192</button>
    `;

    document.getElementById('h2-next').addEventListener('click', () => {
      feedback('success', 'Hashes catch even the smallest tampering. One changed digit produced a completely different hash.');
      advancePuzzle();
    });
  });
}

// === Puzzle 3: Password Cracking & Salting ===
function renderPasswordCrack(ws) {
  addTerm('Rainbow Table', 'A precomputed table mapping common passwords to their hashes, used for fast password cracking.', 4);
  addTerm('Salt', 'Random data added to a password before hashing. The same password with different salts produces different hashes, defeating rainbow tables.', 4);

  const passwords = ['password', '123456', 'letmein', 'dragon', 'monkey'];

  ws.innerHTML = `
    <div style="margin-bottom:16px">
      <span class="io-label">Common Passwords</span>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
        ${passwords.map(p => `<span class="tool-badge">${p}</span>`).join('')}
      </div>
    </div>
    <div class="io-label" style="margin-bottom:8px">Stolen Hash Database</div>
    <div id="h3-hashes" style="font-family:var(--font-mono);font-size:12px"></div>
    <div style="margin-top:16px;text-align:center">
      <button class="btn btn-primary" id="h3-crack">Run Rainbow Table Attack</button>
    </div>
    <div id="h3-results"></div>
  `;

  // Compute and display hashes
  const hashDb = document.getElementById('h3-hashes');

  (async () => {
    const entries = [];
    // Shuffle order so it's not obvious
    const shuffled = [...passwords].sort(() => Math.random() - 0.5);
    for (const pwd of shuffled) {
      const h = await sha256(pwd);
      entries.push({ password: pwd, hash: h });
    }

    hashDb.innerHTML = entries.map((e, i) => `
      <div style="padding:8px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:4px;display:flex;justify-content:space-between;align-items:center">
        <span style="color:var(--text-muted)">User ${i + 1}:</span>
        <span style="color:var(--danger);font-size:11px">${e.hash.slice(0, 32)}...</span>
        <span id="h3-match-${i}" style="color:var(--text-muted);min-width:80px;text-align:right">???</span>
      </div>
    `).join('');

    document.getElementById('h3-crack').addEventListener('click', async () => {
      const btn = document.getElementById('h3-crack');
      btn.disabled = true;
      btn.textContent = 'Cracking...';

      // Simulate cracking with delays
      for (let i = 0; i < entries.length; i++) {
        await new Promise(r => setTimeout(r, 400));
        const el = document.getElementById(`h3-match-${i}`);
        el.textContent = entries[i].password;
        el.style.color = 'var(--success)';
      }

      btn.textContent = 'All passwords cracked!';

      // Show salting demo
      document.getElementById('h3-results').innerHTML = `
        <div class="reflection-box fade-in" style="margin-top:16px">
          <strong>All cracked in seconds.</strong> Because the attacker precomputed hashes for common passwords, matching is instant.
        </div>
        <div style="margin-top:24px">
          <div class="io-label" style="margin-bottom:8px">Now with salting: same password "password" with different salts</div>
          <div id="h3-salted" style="font-family:var(--font-mono);font-size:12px"></div>
          <button class="btn btn-success" id="h3-next" style="margin-top:16px">\u2713 Salting defeats rainbow tables \u2192</button>
        </div>
      `;

      // Compute salted examples
      const saltedContainer = document.getElementById('h3-salted');
      const salts = ['x9f2k', 'a3m7q', 'p1d4z'];
      for (const salt of salts) {
        const h = await sha256(salt + 'password');
        saltedContainer.innerHTML += `
          <div style="padding:8px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:4px">
            <span style="color:var(--warning)">"${salt}"</span> + "password" \u2192 <span style="color:var(--accent);font-size:11px">${h.slice(0, 32)}...</span>
          </div>
        `;
      }

      document.getElementById('h3-next').addEventListener('click', () => {
        feedback('success', 'Hashes are one-way fingerprints. Salts make precomputation useless.');
        showReflection('Hashes verify integrity and protect passwords. But hashing alone doesn\'t tell you <strong>who sent</strong> a message. An attacker could replace both the message AND its hash. You need something more \u2014 and that\'s coming in Act II.');
        unlockTool({ id: 'sha256', name: 'SHA-256', description: 'Cryptographic hash function' });
        showChapterComplete();
      });
    });
  })();
}

function feedback(type, msg) {
  document.getElementById('feedback-area').innerHTML = `
    <div class="feedback-${type}">${type === 'success' ? '\u2713' : '\u2717'} ${msg}</div>
  `;
}

function showReflection(html) {
  const el = document.getElementById('puzzle-instructions');
  el.innerHTML += `<div class="reflection-box fade-in">${html}</div>`;
}

function advancePuzzle() {
  currentPuzzle++;
  updateState({ currentPuzzle });
  if (currentPuzzle < PUZZLES.length) {
    renderPuzzle();
  }
}

function showChapterComplete() {
  const ws = document.getElementById('workspace-area');
  ws.innerHTML = `
    <div class="chapter-complete-banner fade-in">
      <h2>\u2713 Chapter 4 Complete</h2>
      <div class="lesson">
        <p>Hashes are one-way fingerprints. They verify integrity and store passwords safely. But hashing alone doesn't tell you WHO sent a message.</p>
        <p style="margin-top:12px">An attacker could replace both the ciphertext AND the hash. You need a way to prove identity. That requires <strong>asymmetric cryptography</strong> \u2014 the subject of Act II.</p>
      </div>
      <button class="btn btn-primary" id="ch4-next" style="margin-top:24px">Continue to Chapter 5 \u2192</button>
    </div>
  `;
  document.getElementById('ch4-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 5 }));
  });
}
