// Chapter 9: JWTs
// Understanding JSON Web Tokens — structure, verification, and attacks

import { toBase64, fromBase64, sha256 } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 9,
  title: 'JSON Web Tokens',
  act: 'III',
  threat: 'How does a user carry proof of identity?',
};

const PUZZLES = [
  {
    id: 'anatomy',
    title: 'Anatomy of a JWT',
    narrative: `After you log in, the server needs a way to remember you. It could store a session on the server, but that doesn't scale. Instead, it gives you a <strong>token</strong> — a self-contained proof of identity you carry with every request. A JWT has three parts separated by dots: <code>header.payload.signature</code>. The header and payload are just Base64-encoded JSON. The signature proves it hasn't been tampered with.`,
    instructions: `Split the JWT below into its three parts and decode each one.`,
  },
  {
    id: 'verify',
    title: 'Verify the Signature',
    narrative: `The signature is created by hashing the header and payload together with a secret key. When the server receives a JWT, it recomputes the signature and compares. If they match, the token is authentic. If not, someone tampered with it.`,
    instructions: `Verify the JWT's signature using the server's secret key.`,
  },
  {
    id: 'forgery',
    title: 'Forgery Attempt',
    narrative: `What if an attacker intercepts the token and changes <code>"admin": false</code> to <code>"admin": true</code>? They can change the payload, but they don't know the secret key. Without it, they can't produce a valid signature for the modified payload. The server will reject it.`,
    instructions: `Try to forge a JWT by modifying the payload. See what happens to the signature.`,
  },
  {
    id: 'alg-none',
    title: 'The "alg: none" Attack',
    narrative: `In 2015, researchers discovered a devastating flaw in many JWT libraries. The JWT header specifies the algorithm used for signing. What if an attacker changes the algorithm to <code>"none"</code> — meaning "no signature required"? A poorly-implemented server might accept it, granting access without verification. This is why you <strong>never</strong> trust the algorithm field from the token itself.`,
    instructions: `Craft an "alg: none" attack and see which server implementations are vulnerable.`,
  },
];

// Demo JWT parts
const HEADER = { alg: 'HS256', typ: 'JWT' };
const PAYLOAD = { sub: '1234567890', name: 'Alice', admin: false, iat: 1716239022 };
const SECRET = 'cleartext-demo-secret';

function makeJwtParts(header, payload) {
  const h = toBase64(JSON.stringify(header));
  const p = toBase64(JSON.stringify(payload));
  return { h, p };
}

async function makeSignature(headerB64, payloadB64, secret) {
  const hash = await sha256(headerB64 + '.' + payloadB64 + '.' + secret);
  return hash.substring(0, 32);
}

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('JWT (JSON Web Token)', 'A compact, self-contained token format for securely transmitting claims between parties. Consists of header, payload, and signature separated by dots.', 9);
  addTerm('Claims', 'Key-value pairs in a JWT payload that assert facts about the user (e.g., name, role, expiration). Standard claims include sub (subject), iat (issued at), and exp (expiration).', 9);
  addTerm('Header / Payload / Signature', 'The three parts of a JWT. The header specifies the algorithm, the payload carries claims, and the signature ensures integrity. Header and payload are Base64-encoded JSON; the signature is a hash.', 9);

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
  document.getElementById('chapter-title').textContent = `Chapter 9: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'anatomy': renderAnatomy(ws); break;
    case 'verify': renderVerify(ws); break;
    case 'forgery': renderForgery(ws); break;
    case 'alg-none': renderAlgNone(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Anatomy of a JWT ===
function renderAnatomy(ws) {
  const { h, p } = makeJwtParts(HEADER, PAYLOAD);
  const fakeSig = 'SflKxwRJSMeKKF2QT4fwpMeJf32';
  const fullJwt = `${h}.${p}.${fakeSig}`;

  ws.innerHTML = `
    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Raw JWT</div>
      <div style="font-family:var(--font-mono);font-size:12px;word-break:break-all;line-height:1.8">
        <span style="color:var(--danger)">${h}</span><span style="color:var(--text-muted)">.</span><span style="color:var(--accent)">${p}</span><span style="color:var(--text-muted)">.</span><span style="color:var(--success)">${fakeSig}</span>
      </div>
      <div style="display:flex;gap:16px;margin-top:8px;font-size:11px">
        <span style="color:var(--danger)">Header</span>
        <span style="color:var(--accent)">Payload</span>
        <span style="color:var(--success)">Signature</span>
      </div>
    </div>

    <div style="margin-bottom:16px">
      <div style="font-weight:600;margin-bottom:8px">Step 1: How many parts does a JWT have?</div>
      <div style="display:flex;gap:8px">
        <button class="btn" data-parts="2">2</button>
        <button class="btn" data-parts="3">3</button>
        <button class="btn" data-parts="4">4</button>
      </div>
      <div id="parts-feedback" style="margin-top:8px"></div>
    </div>

    <div id="decode-section" style="display:none">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
        <div class="io-box">
          <div class="io-label" style="color:var(--danger)">Header (Base64-decoded)</div>
          <div id="decoded-header" class="io-content" style="font-family:var(--font-mono);font-size:12px;white-space:pre"></div>
        </div>
        <div class="io-box">
          <div class="io-label" style="color:var(--accent)">Payload (Base64-decoded)</div>
          <div id="decoded-payload" class="io-content" style="font-family:var(--font-mono);font-size:12px;white-space:pre"></div>
        </div>
      </div>
      <button class="btn btn-primary" id="decode-btn">Decode Header & Payload</button>
      <div id="decode-feedback" style="margin-top:12px"></div>
    </div>

    <div id="claims-quiz" style="display:none"></div>
  `;

  document.querySelectorAll('[data-parts]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fb = document.getElementById('parts-feedback');
      if (btn.dataset.parts === '3') {
        fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Header, Payload, and Signature — separated by dots.</div>';
        document.getElementById('decode-section').style.display = 'block';
        document.querySelectorAll('[data-parts]').forEach(b => b.disabled = true);
        btn.classList.add('btn-success');
      } else {
        fb.innerHTML = '<div class="feedback-error">\u2717 Count the dots in the JWT. Each dot separates a part.</div>';
      }
    });
  });

  document.getElementById('decode-btn').addEventListener('click', () => {
    const headerJson = fromBase64(h);
    const payloadJson = fromBase64(p);
    document.getElementById('decoded-header').textContent = JSON.stringify(JSON.parse(headerJson), null, 2);
    document.getElementById('decoded-payload').textContent = JSON.stringify(JSON.parse(payloadJson), null, 2);
    document.getElementById('decode-btn').disabled = true;
    document.getElementById('decode-btn').textContent = 'Decoded';

    const quiz = document.getElementById('claims-quiz');
    quiz.style.display = 'block';
    quiz.innerHTML = `
      <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div style="margin-bottom:12px">Reading the claims: What is this user's admin status?</div>
        <div style="display:flex;gap:8px">
          <button class="btn" data-admin="true">admin: true</button>
          <button class="btn" data-admin="false">admin: false</button>
        </div>
        <div id="claims-feedback" style="margin-top:8px"></div>
      </div>
    `;

    quiz.querySelectorAll('[data-admin]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fb = document.getElementById('claims-feedback');
        if (btn.dataset.admin === 'false') {
          fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Alice is NOT an admin. The payload is just Base64 — anyone can read it. The signature is what prevents tampering.</div>';
          setTimeout(() => advancePuzzle(), 1200);
        } else {
          fb.innerHTML = '<div class="feedback-error">\u2717 Look at the decoded payload again carefully.</div>';
        }
      });
    });
  });
}

// === Puzzle 2: Verify the Signature ===
async function renderVerify(ws) {
  const { h, p } = makeJwtParts(HEADER, PAYLOAD);
  const sig = await makeSignature(h, p, SECRET);

  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div class="io-box">
        <div class="io-label">Token Data</div>
        <div class="io-content" style="font-family:var(--font-mono);font-size:11px">
          <div style="color:var(--text-muted);margin-bottom:4px">header.payload:</div>
          <div style="word-break:break-all">${h}.${p}</div>
        </div>
      </div>
      <div class="io-box">
        <div class="io-label">Signature from Token</div>
        <div class="io-content hash-display">${sig}</div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Verification Process</div>
      <div style="font-size:13px;line-height:1.6;margin-bottom:12px">
        The server takes <code>header.payload</code>, hashes it with the secret key, and compares the result to the signature in the token.
      </div>
      <div style="font-family:var(--font-mono);font-size:12px;margin-bottom:12px">
        SHA256(header.payload + secret) = <span id="computed-sig" style="color:var(--text-muted)">???</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <label style="font-size:13px">Server's secret key:</label>
        <input type="text" id="verify-secret" class="text-input" style="width:200px" placeholder="Enter the secret key">
        <button class="btn btn-primary" id="verify-btn">Verify</button>
      </div>
      <div class="hint-callout" style="margin-top:8px;font-size:12px">Hint: The secret is <code>cleartext-demo-secret</code></div>
      <div id="verify-feedback" style="margin-top:8px"></div>
    </div>
  `;

  document.getElementById('verify-btn').addEventListener('click', async () => {
    const inputSecret = document.getElementById('verify-secret').value;
    const computed = await makeSignature(h, p, inputSecret);
    document.getElementById('computed-sig').textContent = computed;
    document.getElementById('computed-sig').style.color = computed === sig ? 'var(--success)' : 'var(--danger)';

    const fb = document.getElementById('verify-feedback');
    if (computed === sig) {
      fb.innerHTML = `
        <div class="feedback-success">\u2713 Signatures match! The token is authentic and unmodified.</div>
        <div class="fade-in" style="margin-top:8px;font-size:13px;color:var(--text-muted)">
          The server never stores your session. It just recomputes the signature on each request.
        </div>
      `;
      setTimeout(() => advancePuzzle(), 1200);
    } else {
      fb.innerHTML = '<div class="feedback-error">\u2717 Signatures don\'t match. Wrong secret key — the server would reject this token.</div>';
    }
  });
}

// === Puzzle 3: Forgery Attempt ===
async function renderForgery(ws) {
  const { h, p } = makeJwtParts(HEADER, PAYLOAD);
  const originalSig = await makeSignature(h, p, SECRET);

  const forgedPayload = { ...PAYLOAD, admin: true };
  const { p: forgedP } = makeJwtParts(HEADER, forgedPayload);

  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:12px;color:var(--accent)">Original Token</div>
        <div style="font-family:var(--font-mono);font-size:11px;line-height:1.8">
          <div style="color:var(--text-muted)">Payload:</div>
          <div style="padding:6px;background:var(--bg-primary);border-radius:4px;margin:4px 0;white-space:pre">${JSON.stringify(PAYLOAD, null, 2)}</div>
          <div style="color:var(--text-muted)">Signature:</div>
          <div class="hash-display" style="margin:4px 0">${originalSig}</div>
        </div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--danger)">
        <div style="font-weight:600;margin-bottom:12px;color:var(--danger)">Forged Token (admin: true)</div>
        <div style="font-family:var(--font-mono);font-size:11px;line-height:1.8">
          <div style="color:var(--text-muted)">Payload:</div>
          <div style="padding:6px;background:var(--bg-primary);border-radius:4px;margin:4px 0;white-space:pre">${JSON.stringify(forgedPayload, null, 2)}</div>
          <div style="color:var(--text-muted)">Signature (reusing original):</div>
          <div class="hash-display" style="margin:4px 0">${originalSig}</div>
        </div>
      </div>
    </div>

    <button class="btn btn-primary" id="forgery-send" style="margin-bottom:16px">Send Forged Token to Server</button>
    <div id="forgery-result" style="display:none"></div>
  `;

  document.getElementById('forgery-send').addEventListener('click', async () => {
    document.getElementById('forgery-send').disabled = true;
    const serverComputed = await makeSignature(h, forgedP, SECRET);
    const result = document.getElementById('forgery-result');
    result.style.display = 'block';

    result.innerHTML = `
      <div class="fade-in" style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
        <div style="font-family:var(--font-mono);font-size:12px;line-height:1.8">
          <div style="color:var(--text-muted)">Server recomputes signature for received payload:</div>
          <div>SHA256(header.forgedPayload + secret) = <span style="color:var(--accent)">${serverComputed}</span></div>
          <div style="margin-top:8px">
            <span style="color:var(--text-muted)">Token's signature:</span> <span style="color:var(--danger)">${originalSig}</span>
          </div>
          <div style="margin-top:4px">
            <span style="color:var(--text-muted)">Computed signature:</span> <span style="color:var(--success)">${serverComputed}</span>
          </div>
          <div style="margin-top:12px;font-size:14px;color:var(--danger);font-weight:600">\u2717 MISMATCH — Token rejected!</div>
        </div>
      </div>

      <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div style="margin-bottom:12px">Why did the forgery fail?</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn" data-reason="payload">The payload was invalid JSON</button>
          <button class="btn" data-reason="signature">The signature doesn't match the modified payload</button>
          <button class="btn" data-reason="expired">The token was expired</button>
        </div>
        <div id="forgery-feedback" style="margin-top:8px"></div>
      </div>
    `;

    result.querySelectorAll('[data-reason]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fb = document.getElementById('forgery-feedback');
        if (btn.dataset.reason === 'signature') {
          fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Changing even one bit of the payload produces a completely different hash. Without the secret key, the attacker cannot forge a valid signature.</div>';
          setTimeout(() => advancePuzzle(), 1200);
        } else if (btn.dataset.reason === 'payload') {
          fb.innerHTML = '<div class="feedback-error">\u2717 The payload JSON is fine. The problem is cryptographic, not syntactic.</div>';
        } else {
          fb.innerHTML = '<div class="feedback-error">\u2717 Expiration isn\'t the issue here. Look at the signatures.</div>';
        }
      });
    });
  });
}

// === Puzzle 4: "alg: none" Attack ===
function renderAlgNone(ws) {
  const noneHeader = { alg: 'none', typ: 'JWT' };
  const attackPayload = { sub: '1234567890', name: 'Eve', admin: true, iat: 1716239022 };
  const { h: noneH, p: noneP } = makeJwtParts(noneHeader, attackPayload);
  const attackJwt = `${noneH}.${noneP}.`;

  ws.innerHTML = `
    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">The Attack</div>
      <div style="font-size:13px;line-height:1.6;margin-bottom:12px">
        The attacker crafts a JWT with <code>"alg": "none"</code> in the header and an empty signature. If the server blindly trusts the algorithm field from the token, it may skip verification entirely.
      </div>
      <div style="font-family:var(--font-mono);font-size:11px;word-break:break-all;padding:8px;background:var(--bg-primary);border-radius:4px">
        <span style="color:var(--danger)">${noneH}</span>.<span style="color:var(--accent)">${noneP}</span>.<span style="color:var(--text-muted)">(empty)</span>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--danger)" id="server-bad">
        <div style="font-weight:600;color:var(--danger);margin-bottom:8px">Server A (Naive)</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:12px;font-family:var(--font-mono)">
          alg = token.header.alg<br>
          if (alg === "none") skip_verify()
        </div>
        <div id="server-a-result" style="min-height:40px"></div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--success)" id="server-good">
        <div style="font-weight:600;color:var(--success);margin-bottom:8px">Server B (Hardened)</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:12px;font-family:var(--font-mono)">
          alg = SERVER_CONFIG.alg<br>
          verify(token, server_secret)
        </div>
        <div id="server-b-result" style="min-height:40px"></div>
      </div>
    </div>

    <button class="btn btn-primary" id="send-attack" style="margin-bottom:16px">Send "alg: none" Token to Both Servers</button>
    <div id="alg-quiz" style="display:none"></div>
  `;

  document.getElementById('send-attack').addEventListener('click', () => {
    document.getElementById('send-attack').disabled = true;

    // Server A - vulnerable
    setTimeout(() => {
      document.getElementById('server-a-result').innerHTML = `
        <div class="fade-in">
          <div style="color:var(--danger);font-weight:600;margin-bottom:4px">\u2713 Token accepted!</div>
          <div style="font-size:12px">Welcome, Eve (admin: true)</div>
          <div style="font-size:11px;color:var(--danger);margin-top:4px">Server trusted the "alg: none" header</div>
        </div>
      `;
    }, 500);

    // Server B - secure
    setTimeout(() => {
      document.getElementById('server-b-result').innerHTML = `
        <div class="fade-in">
          <div style="color:var(--success);font-weight:600;margin-bottom:4px">\u2717 Token rejected!</div>
          <div style="font-size:12px">Invalid signature</div>
          <div style="font-size:11px;color:var(--success);margin-top:4px">Server ignores token's alg claim, uses its own config</div>
        </div>
      `;
    }, 1000);

    setTimeout(() => {
      const quiz = document.getElementById('alg-quiz');
      quiz.style.display = 'block';
      quiz.innerHTML = `
        <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
          <div style="margin-bottom:12px">What is the key lesson of the "alg: none" attack?</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn" data-lesson="never-none">Never allow "none" as an algorithm</button>
            <button class="btn" data-lesson="never-trust">Never trust security parameters that come from the client</button>
            <button class="btn" data-lesson="use-rsa">Always use RSA instead of HMAC</button>
          </div>
          <div id="alg-feedback" style="margin-top:8px"></div>
        </div>
      `;

      quiz.querySelectorAll('[data-lesson]').forEach(btn => {
        btn.addEventListener('click', () => {
          const fb = document.getElementById('alg-feedback');
          if (btn.dataset.lesson === 'never-trust') {
            fb.innerHTML = '<div class="feedback-success">\u2713 Exactly! The broader principle: never let the client dictate how you verify them. The algorithm, the key, the verification logic — all must come from the server\'s own configuration. This applies far beyond JWTs.</div>';
            setTimeout(() => {
              feedback('success', 'JWTs let users carry proof of identity. The signature ensures integrity, but only if the server controls verification.');
              showReflection('<strong>JWTs are a practical application of hashing and encoding.</strong> Base64 is not encryption — anyone can read the payload. The security comes entirely from the signature. And the "alg: none" attack teaches a universal lesson: never trust security parameters that come from the party you\'re trying to verify.');
              unlockTool({ id: 'jwt-decoder', name: 'JWT Decoder', description: 'Decode and inspect JSON Web Tokens' });
              addKey({ id: 'jwt-knowledge', name: 'JWT Understanding', description: 'Knowledge of JWT structure, verification, and common attacks' });
              showChapterComplete();
            }, 800);
          } else if (btn.dataset.lesson === 'never-none') {
            fb.innerHTML = '<div class="feedback-error">\u2717 That\'s part of it, but the deeper lesson is more general. Think about who controls the verification parameters.</div>';
          } else {
            fb.innerHTML = '<div class="feedback-error">\u2717 The algorithm choice isn\'t the issue. The issue is WHO decides which algorithm to use.</div>';
          }
        });
      });
    }, 1800);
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
      <h2>\u2713 Chapter 9 Complete</h2>
      <div class="lesson">
        <p>JWTs encode identity claims in a portable, verifiable token. Base64 provides readability, HMAC provides integrity.</p>
        <p style="margin-top:12px">But tokens only work for one system. What about sending messages between people — messages that are both secret AND provably from you?</p>
      </div>
      <button class="btn btn-primary" id="ch9-next" style="margin-top:24px">Continue to Chapter 10 \u2192</button>
    </div>
  `;
  document.getElementById('ch9-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 10 }));
  });
}
