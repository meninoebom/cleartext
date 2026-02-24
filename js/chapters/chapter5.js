// Chapter 5: Public/Private Keys (Asymmetric Encryption)
// The conceptual turning point — if this chapter is clear, the game works

import { modPow } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 5,
  title: 'Public/Private Keys',
  act: 'II',
  threat: "You need to send a secret to someone you've never met",
};

const PUZZLES = [
  {
    id: 'padlock',
    title: 'The Padlock Metaphor',
    narrative: `Imagine your ally mails you an open padlock. You put your secret message in a box, snap the padlock shut, and send it back. Only they have the key to open it. This is asymmetric encryption: anyone can lock (encrypt with the public key), but only the owner can unlock (decrypt with the private key).`,
    instructions: `Walk through the padlock metaphor. Select the right key for each step.`,
  },
  {
    id: 'encrypt-decrypt',
    title: 'Encrypt & Decrypt',
    narrative: `Now let's do it with numbers. In simplified RSA, encrypting is: ciphertext = message<sup>e</sup> mod n. Decrypting is: message = ciphertext<sup>d</sup> mod n. The public key is (e, n), the private key is (d, n).`,
    instructions: `Encrypt a message using your ally's public key, then watch them decrypt it with their private key. We'll use small numbers so you can verify by hand.`,
  },
  {
    id: 'wrong-key',
    title: 'Wrong Key Disaster',
    narrative: `Keys are directional. If you encrypt with the WRONG public key, the intended recipient can't decrypt it. And if you encrypt with YOUR public key... even you can't read it back. Let's see this failure in action.`,
    instructions: `Try encrypting with the wrong key and observe what happens.`,
  },
];

// Small RSA-like parameters for education
// p=7, q=11 -> n=77, phi=60
// e=13, d=37 (13*37 = 481 = 8*60+1, so d is valid)
const ALLY_PUB = { e: 13, n: 77 };
const ALLY_PRIV = { d: 37, n: 77 };
const YOUR_PUB = { e: 7, n: 55 };  // p=5,q=11,n=55,phi=40,e=7,d=23
const YOUR_PRIV = { d: 23, n: 55 };

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Public Key', 'The key shared openly. Used to encrypt messages TO the owner, or to verify signatures FROM the owner.', 5);
  addTerm('Private Key', 'The key kept secret. Used to decrypt messages sent to you, or to sign messages from you.', 5);
  addTerm('Asymmetric Encryption', 'A system using a pair of keys (public + private). What one encrypts, only the other can decrypt.', 5);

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
  document.getElementById('chapter-title').textContent = `Chapter 5: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'padlock': renderPadlock(ws); break;
    case 'encrypt-decrypt': renderEncryptDecrypt(ws); break;
    case 'wrong-key': renderWrongKey(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Padlock Metaphor ===
function renderPadlock(ws) {
  ws.innerHTML = `
    <div style="max-width:500px;margin:0 auto">
      <div id="padlock-steps"></div>
      <div id="padlock-quiz" style="margin-top:24px"></div>
    </div>
  `;

  const steps = [
    { icon: '\ud83d\udd13', text: 'Ally sends you their <strong>open padlock</strong> (public key)', actor: 'Ally', highlight: 'public key' },
    { icon: '\ud83d\udce6', text: 'You put your <strong>secret message</strong> in a box', actor: 'You', highlight: 'message' },
    { icon: '\ud83d\udd12', text: 'You <strong>snap the padlock shut</strong> (encrypt with their public key)', actor: 'You', highlight: 'encrypt' },
    { icon: '\ud83d\udce8', text: 'You send the <strong>locked box</strong> (ciphertext)', actor: 'You', highlight: 'ciphertext' },
    { icon: '\ud83d\udd11', text: 'Ally uses their <strong>private key</strong> to open it', actor: 'Ally', highlight: 'private key' },
  ];

  const stepsEl = document.getElementById('padlock-steps');
  let shown = 0;

  function showNextStep() {
    if (shown >= steps.length) {
      showQuiz();
      return;
    }
    const s = steps[shown];
    const div = document.createElement('div');
    div.className = 'fade-in';
    div.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:8px;';
    div.innerHTML = `
      <span style="font-size:28px">${s.icon}</span>
      <div>
        <div style="font-size:11px;color:var(--text-muted)">${s.actor}</div>
        <div style="font-size:14px">${s.text}</div>
      </div>
    `;
    stepsEl.appendChild(div);
    shown++;
    setTimeout(showNextStep, 800);
  }

  showNextStep();

  function showQuiz() {
    document.getElementById('padlock-quiz').innerHTML = `
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="margin-bottom:12px;color:var(--text-secondary)">Quick check: Who can open the locked box?</div>
        <div style="display:flex;gap:8px">
          <button class="btn" data-answer="anyone">Anyone with the public key</button>
          <button class="btn" data-answer="ally">Only the ally (private key holder)</button>
          <button class="btn" data-answer="you">Only you (the sender)</button>
        </div>
        <div id="padlock-feedback" style="margin-top:12px"></div>
      </div>
    `;

    document.querySelectorAll('#padlock-quiz [data-answer]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fb = document.getElementById('padlock-feedback');
        if (btn.dataset.answer === 'ally') {
          fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Only the private key holder can decrypt.</div>';
          setTimeout(() => advancePuzzle(), 1000);
        } else if (btn.dataset.answer === 'anyone') {
          fb.innerHTML = '<div class="feedback-error">\u2717 The public key can only LOCK (encrypt). It can\'t unlock.</div>';
        } else {
          fb.innerHTML = '<div class="feedback-error">\u2717 Once you snap the padlock shut, even you can\'t open it. Only the private key holder can.</div>';
        }
      });
    });
  }
}

// === Puzzle 2: Encrypt & Decrypt with numbers ===
function renderEncryptDecrypt(ws) {
  // We'll encrypt small numbers (< n=77) as "messages"
  const message = 42;

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Ally's Public Key</span>
        <div class="io-content" style="color:var(--success)">e = ${ALLY_PUB.e}, n = ${ALLY_PUB.n}</div>
      </div>
      <div class="io-box">
        <span class="io-label">Ally's Private Key <span style="color:var(--danger)">(secret!)</span></span>
        <div class="io-content" style="color:var(--danger)">d = ${ALLY_PRIV.d}, n = ${ALLY_PRIV.n}</div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Your secret message (as a number)</div>
      <div style="font-family:var(--font-mono);font-size:24px;color:var(--text-primary)">${message}</div>
    </div>

    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 1: Encrypt &mdash; ciphertext = message<sup>e</sup> mod n = ${message}<sup>${ALLY_PUB.e}</sup> mod ${ALLY_PUB.n}</div>
      <div style="display:flex;align-items:center;gap:8px">
        <span style="font-size:13px;color:var(--text-muted)">Your answer:</span>
        <input type="number" class="number-input" id="p2-encrypt-answer" style="width:100px">
        <button class="btn btn-primary" id="p2-encrypt-check">Check</button>
      </div>
      <div id="p2-encrypt-feedback" style="margin-top:8px"></div>
    </div>

    <div id="p2-decrypt-section" style="display:none;margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 2: Decrypt &mdash; message = ciphertext<sup>d</sup> mod n</div>
      <div id="p2-decrypt-demo"></div>
    </div>
  `;

  const encrypted = modPow(message, ALLY_PUB.e, ALLY_PUB.n);

  document.getElementById('p2-encrypt-check').addEventListener('click', () => {
    const answer = parseInt(document.getElementById('p2-encrypt-answer').value);
    const fb = document.getElementById('p2-encrypt-feedback');

    if (answer === encrypted) {
      fb.innerHTML = `<div class="feedback-success">\u2713 ${message}<sup>${ALLY_PUB.e}</sup> mod ${ALLY_PUB.n} = ${encrypted}. The ciphertext is ${encrypted}.</div>`;

      // Show decryption
      const section = document.getElementById('p2-decrypt-section');
      section.style.display = 'block';

      const decrypted = modPow(encrypted, ALLY_PRIV.d, ALLY_PRIV.n);
      document.getElementById('p2-decrypt-demo').innerHTML = `
        <div class="fade-in" style="padding:16px;background:var(--bg-primary);border:1px solid var(--border);border-radius:var(--radius);font-family:var(--font-mono)">
          <div>ciphertext<sup>d</sup> mod n = ${encrypted}<sup>${ALLY_PRIV.d}</sup> mod ${ALLY_PRIV.n} = <strong style="color:var(--success)">${decrypted}</strong></div>
          <div style="margin-top:8px;color:var(--success)">\u2713 The ally recovers the original message: ${decrypted}</div>
        </div>
        <div class="reflection-box fade-in" style="margin-top:12px">
          The math works because the public and private keys are <strong>mathematically linked</strong>. What one encrypts, only the other can decrypt. With real RSA, the numbers are hundreds of digits long \u2014 making it computationally impossible to derive the private key from the public key.
        </div>
        <button class="btn btn-success" id="p2-next" style="margin-top:16px">Next: What happens with the wrong key? \u2192</button>
      `;

      document.getElementById('p2-next').addEventListener('click', () => advancePuzzle());
    } else {
      fb.innerHTML = `<div class="feedback-error">\u2717 Not quite. Compute ${message}<sup>${ALLY_PUB.e}</sup> mod ${ALLY_PUB.n}. Hint: you can use modular exponentiation \u2014 the result is less than ${ALLY_PUB.n}.</div>`;
    }
  });
}

// === Puzzle 3: Wrong Key ===
function renderWrongKey(ws) {
  const message = 42;
  const encWithAlly = modPow(message, ALLY_PUB.e, ALLY_PUB.n);
  const encWithYours = modPow(message, YOUR_PUB.e, YOUR_PUB.n);
  const decAllyWithAlly = modPow(encWithAlly, ALLY_PRIV.d, ALLY_PRIV.n);
  const decYoursWithAlly = modPow(encWithYours, ALLY_PRIV.d, ALLY_PRIV.n);
  const decYoursWithYours = modPow(encWithYours, YOUR_PRIV.d, YOUR_PUB.n);

  ws.innerHTML = `
    <div style="margin-bottom:24px">
      <div class="io-label" style="margin-bottom:8px">Scenario: Send message "${message}" to your ally</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--success)">
          <div style="color:var(--success);font-weight:600;margin-bottom:8px">\u2713 Correct: Encrypt with ALLY'S public key</div>
          <div style="font-family:var(--font-mono);font-size:13px">
            <div>Encrypt: ${message}<sup>${ALLY_PUB.e}</sup> mod ${ALLY_PUB.n} = ${encWithAlly}</div>
            <div style="margin-top:4px">Ally decrypts: ${encWithAlly}<sup>${ALLY_PRIV.d}</sup> mod ${ALLY_PRIV.n} = <strong style="color:var(--success)">${decAllyWithAlly}</strong> \u2713</div>
          </div>
        </div>
        <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--danger)">
          <div style="color:var(--danger);font-weight:600;margin-bottom:8px">\u2717 Wrong: Encrypt with YOUR public key</div>
          <div style="font-family:var(--font-mono);font-size:13px">
            <div>Encrypt: ${message}<sup>${YOUR_PUB.e}</sup> mod ${YOUR_PUB.n} = ${encWithYours}</div>
            <div style="margin-top:4px">Ally decrypts: ${encWithYours}<sup>${ALLY_PRIV.d}</sup> mod ${ALLY_PRIV.n} = <strong style="color:var(--danger)">${decYoursWithAlly}</strong> \u2717 Garbage!</div>
          </div>
        </div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div style="color:var(--text-secondary);margin-bottom:12px">What about you? Can you decrypt the message you encrypted with your own public key?</div>
      <div style="font-family:var(--font-mono);font-size:13px">
        You decrypt: ${encWithYours}<sup>${YOUR_PRIV.d}</sup> mod ${YOUR_PUB.n} = <strong style="color:var(--warning)">${decYoursWithYours}</strong>
        ${decYoursWithYours === message
          ? ' \u2014 You CAN read it, but your ally CANNOT. The message went to yourself.'
          : ' \u2014 Even that doesn\'t give back the original cleanly with mismatched n values.'}
      </div>
    </div>

    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius);margin-bottom:16px">
      <div style="margin-bottom:8px">Quick check: You want to send a secret to Alice. Which key do you use?</div>
      <div style="display:flex;gap:8px">
        <button class="btn" data-key="your-pub">Your public key</button>
        <button class="btn" data-key="your-priv">Your private key</button>
        <button class="btn" data-key="alice-pub">Alice's public key</button>
        <button class="btn" data-key="alice-priv">Alice's private key</button>
      </div>
      <div id="p3-feedback" style="margin-top:8px"></div>
    </div>
  `;

  document.querySelectorAll('[data-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fb = document.getElementById('p3-feedback');
      if (btn.dataset.key === 'alice-pub') {
        fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Encrypt with the RECIPIENT\'s public key. Only their private key can decrypt it.</div>';
        feedback('success', 'Public key = encrypt/lock. Private key = decrypt/unlock. Keys are directional.');
        showReflection('<strong>Public key = encrypt/lock. Private key = decrypt/unlock.</strong> You can send secrets to strangers \u2014 as long as you have their public key. But how do you know a public key really belongs to who it claims? That\'s the trust problem, coming in Chapter 7.');
        unlockTool({ id: 'asymmetric', name: 'Pub/Priv Keys', description: 'Asymmetric encryption with key pairs' });
        addKey({ id: 'your-keypair', name: 'Your Keypair', description: 'Your public + private key pair' });
        addKey({ id: 'ally-pubkey', name: "Ally's Pub Key", description: "Your ally's public key" });
        showChapterComplete();
      } else if (btn.dataset.key === 'alice-priv') {
        fb.innerHTML = '<div class="feedback-error">\u2717 You don\'t have Alice\'s private key \u2014 and you shouldn\'t! That\'s HER secret.</div>';
      } else if (btn.dataset.key === 'your-priv') {
        fb.innerHTML = '<div class="feedback-error">\u2717 That would create a digital signature (covered in Ch 6), not encrypt for Alice.</div>';
      } else {
        fb.innerHTML = '<div class="feedback-error">\u2717 That encrypts to yourself. Alice can\'t decrypt with her keys.</div>';
      }
    });
  });
}

function feedback(type, msg) {
  document.getElementById('feedback-area').innerHTML = `<div class="feedback-${type}">${type === 'success' ? '\u2713' : '\u2717'} ${msg}</div>`;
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
      <h2>\u2713 Chapter 5 Complete</h2>
      <div class="lesson">
        <p>Public key = encrypt/lock. Private key = decrypt/unlock. You can send secrets to strangers.</p>
        <p style="margin-top:12px">But encryption only provides <strong>secrecy</strong>. It doesn't prove who sent the message. Next: <strong>digital signatures</strong> \u2014 the inverse of what you just learned.</p>
      </div>
      <button class="btn btn-primary" id="ch5-next" style="margin-top:24px">Continue to Chapter 6 \u2192</button>
    </div>
  `;
  document.getElementById('ch5-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 6 }));
  });
}
