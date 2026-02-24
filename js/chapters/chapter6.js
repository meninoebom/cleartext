// Chapter 6: Digital Signatures
// The inverse of encryption — proving WHO sent a message

import { modPow } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 6,
  title: 'Digital Signatures',
  act: 'II',
  threat: 'Anyone could have sent this message',
};

const PUZZLES = [
  {
    id: 'sign-verify',
    title: 'Sign & Verify',
    narrative: `In Chapter 5, you encrypted with someone's <strong>public key</strong> so only they could read it. Digital signatures flip this: you process a message with your <strong>private key</strong> to create a signature. Anyone with your <strong>public key</strong> can verify it came from you. The math is the same — the direction is reversed.`,
    instructions: `Sign a message with your private key. Then verify the signature using your public key.`,
  },
  {
    id: 'forgery',
    title: 'Forgery Fails',
    narrative: `An adversary intercepts your communication and sends a forged message, claiming to be you. But they don't have your private key — so they can't produce a valid signature. Let's watch their forgery fall apart.`,
    instructions: `The adversary forges a message. Check the signature to detect the fraud.`,
  },
  {
    id: 'sign-not-encrypt',
    title: 'Signing ≠ Encrypting',
    narrative: `A common misconception: "If I sign a message, it must be secret." Wrong. A signature proves <strong>authorship</strong>, not <strong>secrecy</strong>. The signed message is still readable by everyone. Signing and encrypting solve different problems.`,
    instructions: `Observe that a signed message is still readable. Then identify what signing proves vs. what encryption proves.`,
  },
  {
    id: 'order-matters',
    title: 'Encrypt-then-Sign vs Sign-then-Encrypt',
    narrative: `When you need both secrecy AND authenticity, you must combine encryption and signing. But the order matters. <strong>Sign-then-encrypt</strong>: you sign the plaintext, then encrypt everything. <strong>Encrypt-then-sign</strong>: you encrypt first, then sign the ciphertext. Each has different security properties.`,
    instructions: `Walk through both orderings and identify the vulnerability in one of them.`,
  },
];

// Reuse key params from Ch5 for continuity
// Your keys: p=5,q=11,n=55,phi=40,e=7,d=23
const YOUR_PUB = { e: 7, n: 55 };
const YOUR_PRIV = { d: 23, n: 55 };
// Ally keys: p=7,q=11,n=77,phi=60,e=13,d=37
const ALLY_PUB = { e: 13, n: 77 };
const ALLY_PRIV = { d: 37, n: 77 };

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Digital Signature', 'A value produced by processing a message with a private key. Anyone with the corresponding public key can verify it, proving the message came from the key owner.', 6);
  addTerm('Verification', 'The process of checking a digital signature against a public key to confirm the message is authentic and unaltered.', 6);
  addTerm('Non-repudiation', 'The property that a signer cannot deny having signed a message, since only their private key could have produced the signature.', 6);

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
  document.getElementById('chapter-title').textContent = `Chapter 6: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'sign-verify': renderSignVerify(ws); break;
    case 'forgery': renderForgery(ws); break;
    case 'sign-not-encrypt': renderSignNotEncrypt(ws); break;
    case 'order-matters': renderOrderMatters(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Sign & Verify ===
function renderSignVerify(ws) {
  const message = 42;
  // Signing: signature = message^d mod n (using signer's private key)
  const signature = modPow(message, YOUR_PRIV.d, YOUR_PUB.n);
  // Verification: recovered = signature^e mod n (using signer's public key)
  const recovered = modPow(signature, YOUR_PUB.e, YOUR_PUB.n);

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Your Private Key <span style="color:var(--danger)">(secret)</span></span>
        <div class="io-content" style="color:var(--danger)">d = ${YOUR_PRIV.d}, n = ${YOUR_PUB.n}</div>
      </div>
      <div class="io-box">
        <span class="io-label">Your Public Key <span style="color:var(--success)">(shared)</span></span>
        <div class="io-content" style="color:var(--success)">e = ${YOUR_PUB.e}, n = ${YOUR_PUB.n}</div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Message to sign (as a number)</div>
      <div style="font-family:var(--font-mono);font-size:24px;color:var(--text-primary)">${message}</div>
    </div>

    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 1: Sign &mdash; signature = message<sup>d</sup> mod n = ${message}<sup>${YOUR_PRIV.d}</sup> mod ${YOUR_PUB.n}</div>
      <div style="display:flex;align-items:center;gap:8px">
        <span style="font-size:13px;color:var(--text-muted)">Signature:</span>
        <input type="number" class="number-input" id="p1-sign-answer" style="width:100px">
        <button class="btn btn-primary" id="p1-sign-check">Check</button>
      </div>
      <div id="p1-sign-feedback" style="margin-top:8px"></div>
    </div>

    <div id="p1-verify-section" style="display:none;margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Step 2: Verify &mdash; recovered = signature<sup>e</sup> mod n</div>
      <div id="p1-verify-demo"></div>
    </div>
  `;

  document.getElementById('p1-sign-check').addEventListener('click', () => {
    const answer = parseInt(document.getElementById('p1-sign-answer').value);
    const fb = document.getElementById('p1-sign-feedback');

    if (answer === signature) {
      fb.innerHTML = `<div class="feedback-success">\u2713 ${message}<sup>${YOUR_PRIV.d}</sup> mod ${YOUR_PUB.n} = ${signature}. That's the signature!</div>`;

      const section = document.getElementById('p1-verify-section');
      section.style.display = 'block';

      document.getElementById('p1-verify-demo').innerHTML = `
        <div class="fade-in" style="padding:16px;background:var(--bg-primary);border:1px solid var(--border);border-radius:var(--radius);font-family:var(--font-mono)">
          <div>Anyone can verify using your public key:</div>
          <div style="margin-top:8px">signature<sup>e</sup> mod n = ${signature}<sup>${YOUR_PUB.e}</sup> mod ${YOUR_PUB.n} = <strong style="color:var(--success)">${recovered}</strong></div>
          <div style="margin-top:8px;color:var(--success)">\u2713 Recovered value matches the original message (${message}). Signature is valid!</div>
        </div>
        <div class="reflection-box fade-in" style="margin-top:12px">
          Notice the inversion: encryption uses the <strong>public key</strong> to lock, the <strong>private key</strong> to unlock. Signing uses the <strong>private key</strong> to sign, the <strong>public key</strong> to verify. Same math, opposite direction.
        </div>
        <button class="btn btn-success" id="p1-next" style="margin-top:16px">Next: What about forgery? \u2192</button>
      `;

      document.getElementById('p1-next').addEventListener('click', () => advancePuzzle());
    } else {
      fb.innerHTML = `<div class="feedback-error">\u2717 Not quite. Compute ${message}<sup>${YOUR_PRIV.d}</sup> mod ${YOUR_PUB.n}. The result is less than ${YOUR_PUB.n}.</div>`;
    }
  });
}

// === Puzzle 2: Forgery Fails ===
function renderForgery(ws) {
  const realMessage = 42;
  const forgedMessage = 31;
  const realSig = modPow(realMessage, YOUR_PRIV.d, YOUR_PUB.n);
  // Adversary doesn't have your private key, so they guess a random signature
  const fakeSig = 19;
  const recoveredFromFake = modPow(fakeSig, YOUR_PUB.e, YOUR_PUB.n);

  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--success)">
        <div style="color:var(--success);font-weight:600;margin-bottom:8px">\u2713 Your real signed message</div>
        <div style="font-family:var(--font-mono);font-size:13px">
          <div>Message: ${realMessage}</div>
          <div>Signature: ${realSig}</div>
          <div style="margin-top:8px">Verify: ${realSig}<sup>${YOUR_PUB.e}</sup> mod ${YOUR_PUB.n} = <strong style="color:var(--success)">${modPow(realSig, YOUR_PUB.e, YOUR_PUB.n)}</strong></div>
          <div style="color:var(--success)">${modPow(realSig, YOUR_PUB.e, YOUR_PUB.n)} = ${realMessage} \u2713 Match!</div>
        </div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--danger)">
        <div style="color:var(--danger);font-weight:600;margin-bottom:8px">\u2717 Adversary's forged message</div>
        <div style="font-family:var(--font-mono);font-size:13px">
          <div>Forged message: ${forgedMessage}</div>
          <div>Fake signature: ${fakeSig} <span style="color:var(--text-muted)">(guessed)</span></div>
          <div style="margin-top:8px">Verify: ${fakeSig}<sup>${YOUR_PUB.e}</sup> mod ${YOUR_PUB.n} = <strong style="color:var(--danger)">${recoveredFromFake}</strong></div>
          <div style="color:var(--danger)">${recoveredFromFake} \u2260 ${forgedMessage} \u2717 Mismatch!</div>
        </div>
      </div>
    </div>

    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
      <div style="margin-bottom:12px">Why can't the adversary produce a valid signature for their message?</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        <button class="btn" data-answer="no-priv">They don't have your private key</button>
        <button class="btn" data-answer="wrong-msg">The message is different</button>
        <button class="btn" data-answer="math-hard">The math is too hard</button>
      </div>
      <div id="p2-feedback" style="margin-top:8px"></div>
    </div>
  `;

  document.querySelectorAll('[data-answer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fb = document.getElementById('p2-feedback');
      if (btn.dataset.answer === 'no-priv') {
        fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Without your private key, they cannot compute a signature that your public key will validate. This is non-repudiation: only the private key holder can sign.</div>';
        setTimeout(() => advancePuzzle(), 1200);
      } else if (btn.dataset.answer === 'wrong-msg') {
        fb.innerHTML = '<div class="feedback-error">\u2717 The message being different is part of it, but even if they used the same message, they still can\'t sign it. The core reason is about the key.</div>';
      } else {
        fb.innerHTML = '<div class="feedback-error">\u2717 It\'s not about difficulty — it\'s about a missing ingredient. What do you need to create a signature?</div>';
      }
    });
  });
}

// === Puzzle 3: Signing != Encrypting ===
function renderSignNotEncrypt(ws) {
  const message = 42;
  const signature = modPow(message, YOUR_PRIV.d, YOUR_PUB.n);

  ws.innerHTML = `
    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:12px">A signed message in transit</div>
      <div style="font-family:var(--font-mono);font-size:14px">
        <div style="margin-bottom:4px"><span style="color:var(--text-muted)">Message:</span> <strong style="font-size:20px">${message}</strong> <span style="color:var(--warning)">&larr; Still readable by everyone!</span></div>
        <div><span style="color:var(--text-muted)">Signature:</span> ${signature}</div>
      </div>
    </div>

    <div class="hint-callout" style="margin-bottom:16px">
      The message is sent <strong>in the clear</strong>. The signature is attached alongside it. Anyone can read the message — the signature only lets them verify who wrote it.
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:8px;color:var(--accent)">Signing proves:</div>
        <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.6">
          <li>Who sent the message (authenticity)</li>
          <li>The message wasn't altered (integrity)</li>
          <li>The sender can't deny sending it (non-repudiation)</li>
        </ul>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:8px;color:var(--accent)">Encryption proves:</div>
        <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.6">
          <li>Only the recipient can read it (confidentiality)</li>
          <li>Does NOT prove who sent it</li>
          <li>Does NOT prevent tampering with ciphertext</li>
        </ul>
      </div>
    </div>

    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
      <div style="margin-bottom:12px">Match each goal to the right tool:</div>
      <div id="p3-matching" style="display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;align-items:center;gap:12px">
          <span style="width:200px">"Only Alice can read this"</span>
          <button class="btn" data-q="secrecy" data-a="encrypt">Encrypt</button>
          <button class="btn" data-q="secrecy" data-a="sign">Sign</button>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <span style="width:200px">"This is really from Bob"</span>
          <button class="btn" data-q="auth" data-a="encrypt">Encrypt</button>
          <button class="btn" data-q="auth" data-a="sign">Sign</button>
        </div>
      </div>
      <div id="p3-feedback" style="margin-top:12px"></div>
    </div>
  `;

  const answers = {};
  const correct = { secrecy: 'encrypt', auth: 'sign' };

  document.querySelectorAll('#p3-matching [data-q]').forEach(btn => {
    btn.addEventListener('click', () => {
      answers[btn.dataset.q] = btn.dataset.a;
      // Highlight selection
      document.querySelectorAll(`[data-q="${btn.dataset.q}"]`).forEach(b => b.classList.remove('btn-primary'));
      btn.classList.add('btn-primary');

      if (Object.keys(answers).length === 2) {
        const fb = document.getElementById('p3-feedback');
        if (answers.secrecy === correct.secrecy && answers.auth === correct.auth) {
          fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Encryption for secrecy, signing for authenticity. They solve different problems and are often combined.</div>';
          setTimeout(() => advancePuzzle(), 1200);
        } else {
          fb.innerHTML = '<div class="feedback-error">\u2717 Not quite. Think about what each operation proves. Encryption hides content. Signing proves identity.</div>';
        }
      }
    });
  });
}

// === Puzzle 4: Encrypt-then-Sign vs Sign-then-Encrypt ===
function renderOrderMatters(ws) {
  const message = 42;
  const signature = modPow(message, YOUR_PRIV.d, YOUR_PUB.n);
  const encrypted = modPow(message, ALLY_PUB.e, ALLY_PUB.n);
  const sigOfCiphertext = modPow(encrypted, YOUR_PRIV.d, YOUR_PUB.n);

  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:12px;color:var(--accent)">Sign-then-Encrypt</div>
        <div style="font-family:var(--font-mono);font-size:12px;line-height:1.8">
          <div>1. Sign message: sig = ${message}<sup>d</sup> mod ${YOUR_PUB.n} = ${signature}</div>
          <div>2. Package: {msg: ${message}, sig: ${signature}}</div>
          <div>3. Encrypt package with ally's public key</div>
          <div style="margin-top:8px;color:var(--text-muted)">Ally decrypts, then verifies signature</div>
        </div>
        <div style="margin-top:12px;padding:8px;background:var(--bg-primary);border-radius:4px;font-size:13px">
          <span style="color:var(--warning)">\u26a0 Vulnerability:</span> Ally decrypts and sees valid signature. But ally could <strong>re-encrypt</strong> the signed content to a third party, making it look like YOU sent it to them.
        </div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:12px;color:var(--accent)">Encrypt-then-Sign</div>
        <div style="font-family:var(--font-mono);font-size:12px;line-height:1.8">
          <div>1. Encrypt: ct = ${message}<sup>${ALLY_PUB.e}</sup> mod ${ALLY_PUB.n} = ${encrypted}</div>
          <div>2. Sign ciphertext: sig = ${encrypted}<sup>d</sup> mod ${YOUR_PUB.n} = ${sigOfCiphertext}</div>
          <div>3. Send: {ct: ${encrypted}, sig: ${sigOfCiphertext}}</div>
          <div style="margin-top:8px;color:var(--text-muted)">Recipient verifies sig on ciphertext, then decrypts</div>
        </div>
        <div style="margin-top:12px;padding:8px;background:var(--bg-primary);border-radius:4px;font-size:13px">
          <span style="color:var(--success)">\u2713 Safer:</span> The signature covers the ciphertext. Tampering with the ciphertext invalidates the signature. The recipient's identity isn't in the signature, so forwarding is less misleading.
        </div>
      </div>
    </div>

    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
      <div style="margin-bottom:12px">Which ordering is generally preferred for secure communication?</div>
      <div style="display:flex;gap:8px">
        <button class="btn" data-order="ste">Sign-then-Encrypt</button>
        <button class="btn" data-order="ets">Encrypt-then-Sign</button>
        <button class="btn" data-order="neither">Doesn't matter</button>
      </div>
      <div id="p4-feedback" style="margin-top:8px"></div>
    </div>
  `;

  document.querySelectorAll('[data-order]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fb = document.getElementById('p4-feedback');
      if (btn.dataset.order === 'ets') {
        fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Encrypt-then-sign is generally preferred. The signature protects the ciphertext from tampering, and it avoids the forwarding vulnerability of sign-then-encrypt.</div>';
        feedback('success', 'Digital signatures prove authorship and integrity. Combined with encryption, you get both secrecy and authenticity.');
        showReflection('<strong>Signatures are the inverse of encryption.</strong> Private key signs, public key verifies. They prove WHO sent a message, not secrecy. In practice, messages are hashed first, and the hash is signed (more efficient). But the principle is identical to what you just learned.');
        unlockTool({ id: 'signatures', name: 'Digital Signatures', description: 'Sign messages and verify signatures with key pairs' });
        showChapterComplete();
      } else if (btn.dataset.order === 'ste') {
        fb.innerHTML = '<div class="feedback-error">\u2717 Sign-then-encrypt has the forwarding vulnerability. The ally could re-encrypt your signed content to a third party.</div>';
      } else {
        fb.innerHTML = '<div class="feedback-error">\u2717 The order matters! One approach has a vulnerability the other doesn\'t.</div>';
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
      <h2>\u2713 Chapter 6 Complete</h2>
      <div class="lesson">
        <p>Digital signatures prove authorship and integrity. Private key signs, public key verifies.</p>
        <p style="margin-top:12px">But there's still a problem: how do you know a public key <strong>really belongs</strong> to who it claims? Someone could publish a fake public key claiming to be your bank. Next: <strong>certificates and trust</strong>.</p>
      </div>
      <button class="btn btn-primary" id="ch6-next" style="margin-top:24px">Continue to Chapter 7 \u2192</button>
    </div>
  `;
  document.getElementById('ch6-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 7 }));
  });
}
