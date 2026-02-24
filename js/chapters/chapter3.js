// Chapter 3: Encoding ≠ Encryption

import { toBase64, fromBase64, toHex, fromHex } from '../engine/crypto.js';
import { updateState, getState, unlockTool } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 3,
  title: 'Encoding \u2260 Encryption',
  act: 'I',
  threat: 'You received a blob of data. What is it?',
};

const PUZZLES = [
  {
    id: 'decode-base64',
    title: 'Base64 Is Not Secret',
    narrative: `A careless operative "secured" their message by encoding it in Base64. They think it's unreadable. You're about to prove them wrong.`,
    instructions: `Decode the Base64 string to reveal the plaintext message. Encoding is just a format change \u2014 it provides zero security.`,
  },
  {
    id: 'villain-base64',
    title: 'The Villain\'s "Encryption"',
    narrative: `An enemy agent stored passwords "encrypted" in Base64. Your team intercepted the file. Let's see how much protection this offers.`,
    instructions: `Decode each "encrypted" password. Notice how trivially they're recovered.`,
  },
  {
    id: 'multi-layer',
    title: 'Unwrapping the Onion',
    narrative: `Real-world data is often encoded in multiple layers. A value might be hex-encoded, then Base64-encoded, then URL-encoded. Each layer is just a format transformation \u2014 you peel them back one at a time.`,
    instructions: `Unwrap the multi-layered encoded data. Identify each encoding and decode in the right order.`,
  },
];

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Base64', 'An encoding that represents binary data using 64 printable ASCII characters. NOT encryption \u2014 trivially reversible.', 3);
  addTerm('Hexadecimal', 'A base-16 number system using 0-9 and A-F. Each byte becomes two hex characters.', 3);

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
  document.getElementById('chapter-title').textContent = `Chapter 3: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');
  switch (puzzle.id) {
    case 'decode-base64': renderDecodeBase64(ws); break;
    case 'villain-base64': renderVillainBase64(ws); break;
    case 'multi-layer': renderMultiLayer(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Decode Base64 ===
function renderDecodeBase64(ws) {
  const secret = 'THE RENDEZVOUS IS AT MIDNIGHT';
  const encoded = toBase64(secret);

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">"Encrypted" message</span>
        <div class="io-content" style="color:var(--warning)">${encoded}</div>
      </div>
    </div>
    <div style="margin:16px 0;text-align:center">
      <button class="btn btn-primary" id="b64-decode">Decode Base64</button>
    </div>
    <div class="io-box">
      <span class="io-label">Result</span>
      <div class="io-content" id="b64-result" style="min-height:40px"></div>
    </div>
    <div id="b64-next-area"></div>
  `;

  document.getElementById('b64-decode').addEventListener('click', () => {
    const result = document.getElementById('b64-result');
    // Animate decoding character by character
    const decoded = fromBase64(encoded);
    result.style.color = 'var(--success)';
    let i = 0;
    const interval = setInterval(() => {
      result.textContent = decoded.slice(0, i + 1);
      i++;
      if (i >= decoded.length) {
        clearInterval(interval);
        feedback('success', 'Decoded instantly. Base64 is NOT encryption \u2014 it\'s a format anyone can reverse.');
        document.getElementById('b64-next-area').innerHTML = `
          <div class="reflection-box fade-in" style="margin-top:16px">
            Base64 encodes binary data into printable ASCII characters. It's used everywhere \u2014 email attachments, data URIs, JWTs. But it provides <strong>absolutely zero security</strong>. If someone tells you data is "encrypted" in Base64, it's not.
          </div>
          <button class="btn btn-success" id="b64-next" style="margin-top:12px">Next \u2192</button>
        `;
        document.getElementById('b64-next').addEventListener('click', () => advancePuzzle());
      }
    }, 30);
  });
}

// === Puzzle 2: Villain's Base64 passwords ===
function renderVillainBase64(ws) {
  const passwords = [
    { user: 'admin', pass: 'letmein123' },
    { user: 'general', pass: 'topsecret' },
    { user: 'operator', pass: 'password1' },
  ];

  ws.innerHTML = `
    <div class="io-label" style="margin-bottom:12px">Stolen "encrypted" password file</div>
    <div id="pw-entries">
      ${passwords.map((p, i) => `
        <div style="display:flex;align-items:center;gap:12px;padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:8px">
          <span style="min-width:80px;color:var(--text-muted)">${p.user}</span>
          <span style="flex:1;font-family:var(--font-mono);font-size:13px;color:var(--danger)">${toBase64(p.pass)}</span>
          <button class="btn" id="pw-decode-${i}" style="font-size:12px">Decode</button>
          <span id="pw-result-${i}" style="min-width:100px;font-family:var(--font-mono);font-size:13px;color:var(--success)"></span>
        </div>
      `).join('')}
    </div>
    <div id="pw-done" style="margin-top:16px"></div>
  `;

  let decoded = 0;
  passwords.forEach((p, i) => {
    document.getElementById(`pw-decode-${i}`).addEventListener('click', () => {
      document.getElementById(`pw-result-${i}`).textContent = p.pass;
      document.getElementById(`pw-decode-${i}`).disabled = true;
      decoded++;
      if (decoded === passwords.length) {
        document.getElementById('pw-done').innerHTML = `
          <div class="reflection-box fade-in">
            All passwords decoded in seconds. <strong>Encoding provides zero protection.</strong> This is why real systems use hashing (Chapter 4), not encoding, for password storage.
          </div>
          <button class="btn btn-success" id="pw-next" style="margin-top:12px">Next \u2192</button>
        `;
        document.getElementById('pw-next').addEventListener('click', () => advancePuzzle());
      }
    });
  });
}

// === Puzzle 3: Multi-layer decoding ===
function renderMultiLayer(ws) {
  const original = 'AGENT CODENAME: SPHINX';
  const hexed = toHex(original);
  const b64d = toBase64(hexed);

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Encoded data (2 layers)</span>
        <div class="io-content" style="word-break:break-all;font-size:13px">${b64d}</div>
      </div>
    </div>
    <div style="margin:16px 0;font-size:14px;color:var(--text-secondary)">This data has been hex-encoded, then Base64-encoded. Decode in reverse order.</div>
    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 1: Decode Base64</div>
      <button class="btn" id="ml-step1">Decode Base64</button>
      <div class="io-content" id="ml-after1" style="margin-top:8px;min-height:40px;font-size:12px"></div>
    </div>
    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 2: Decode Hex</div>
      <button class="btn" id="ml-step2" disabled>Decode Hex</button>
      <div class="io-content" id="ml-after2" style="margin-top:8px;min-height:40px"></div>
    </div>
    <div id="ml-done"></div>
  `;

  document.getElementById('ml-step1').addEventListener('click', () => {
    const result = fromBase64(b64d);
    document.getElementById('ml-after1').textContent = result;
    document.getElementById('ml-after1').style.color = 'var(--warning)';
    document.getElementById('ml-step1').disabled = true;
    document.getElementById('ml-step2').disabled = false;
    feedback('info', 'Layer 1 removed. This looks like hex \u2014 pairs of characters 0-9, a-f.');
  });

  document.getElementById('ml-step2').addEventListener('click', () => {
    const result = fromHex(hexed);
    document.getElementById('ml-after2').textContent = result;
    document.getElementById('ml-after2').style.color = 'var(--success)';
    document.getElementById('ml-step2').disabled = true;
    feedback('success', `Fully decoded: "${result}"`);

    document.getElementById('ml-done').innerHTML = `
      <div class="reflection-box fade-in" style="margin-top:16px">
        <strong>Encoding is transformation, not protection.</strong> Recognizing encoding formats is a real-world skill \u2014 you'll need it when we get to JWTs in Chapter 9, where the header and payload are just Base64.
      </div>
      <button class="btn btn-success" id="ml-next" style="margin-top:12px">\u2713 Encoding \u2260 Encryption \u2192</button>
    `;

    document.getElementById('ml-next').addEventListener('click', () => {
      addTerm('Encoding', 'A reversible format transformation (like Base64 or Hex). Provides no security \u2014 anyone can decode it.', 3);
      unlockTool({ id: 'base64', name: 'Base64', description: 'Encode/decode Base64' });
      unlockTool({ id: 'hex', name: 'Hex', description: 'Encode/decode hexadecimal' });
      showChapterComplete();
    });
  });
}

function feedback(type, msg) {
  document.getElementById('feedback-area').innerHTML = `<div class="feedback-${type === 'info' ? 'info' : type}">${type === 'success' ? '\u2713' : type === 'error' ? '\u2717' : '\u2139'} ${msg}</div>`;
}

function advancePuzzle() {
  currentPuzzle++;
  updateState({ currentPuzzle });
  if (currentPuzzle < PUZZLES.length) renderPuzzle();
}

function showChapterComplete() {
  document.getElementById('workspace-area').innerHTML = `
    <div class="chapter-complete-banner fade-in">
      <h2>\u2713 Chapter 3 Complete</h2>
      <div class="lesson">
        <p>Encoding is transformation, not protection. Base64, hex, and URL encoding are formats \u2014 anyone can reverse them.</p>
        <p style="margin-top:12px">Now you can spot the difference between encoding and encryption. Next: <strong>hash functions</strong> \u2014 one-way transformations that can detect tampering.</p>
      </div>
      <button class="btn btn-primary" id="ch3-next" style="margin-top:24px">Continue to Chapter 4 \u2192</button>
    </div>
  `;
  document.getElementById('ch3-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 4 }));
  });
}
