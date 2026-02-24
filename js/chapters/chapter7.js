// Chapter 7: Certificates & Trust
// How do you know a public key belongs to who it claims?

import { modPow } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 7,
  title: 'Certificates & Trust',
  act: 'II',
  threat: "A server says it's your bank. How do you know?",
};

const PUZZLES = [
  {
    id: 'impersonation',
    title: 'The Impersonation Problem',
    narrative: `You want to connect to your bank online. A server hands you a public key and says "I'm YourBank." But an attacker could do the same thing. Two servers, two public keys, both claiming to be YourBank. You have no way to tell which is real. This is the <strong>trust problem</strong> that signatures alone don't solve.`,
    instructions: `Two servers present public keys. Try to figure out which one is the real bank — and discover that you can't.`,
  },
  {
    id: 'ca-signs',
    title: 'Certificate Authority',
    narrative: `The solution: a trusted third party — a <strong>Certificate Authority (CA)</strong>. The CA verifies the bank's identity, then signs the bank's public key with the CA's private key. This signed bundle is a <strong>certificate</strong>. You already trust the CA (its public key is built into your browser). So you can verify the CA's signature on the bank's cert.`,
    instructions: `The CA signs the bank's public key. Verify the CA's signature to confirm the bank is authentic.`,
  },
  {
    id: 'chain-of-trust',
    title: 'Chain of Trust',
    narrative: `In practice, Root CAs don't sign every certificate directly. They sign <strong>Intermediate CAs</strong>, which sign end-entity certificates (like your bank's). This creates a chain: Root CA \u2192 Intermediate CA \u2192 Bank. You verify the chain from bottom to top, each signature checked with the issuer's public key.`,
    instructions: `Verify a three-link certificate chain: Bank cert \u2192 Intermediate CA \u2192 Root CA.`,
  },
  {
    id: 'self-signed',
    title: 'Self-Signed Warning',
    narrative: `What if a certificate is signed by its own private key? That's a <strong>self-signed certificate</strong>. It's mathematically valid — the signature checks out. But it proves nothing about identity, because anyone can create one. This is why your browser shows a scary warning for self-signed certs.`,
    instructions: `Examine a self-signed certificate. Determine why it's untrustworthy despite the valid signature.`,
  },
];

// CA keys: p=7,q=13 -> n=91, phi=72, e=5, d=29 (5*29=145=2*72+1)
const CA_PUB = { e: 5, n: 91 };
const CA_PRIV = { d: 29, n: 91 };

// Intermediate CA keys: p=5,q=17 -> n=85, phi=64, e=3, d=43 (3*43=129=2*64+1)
const INTER_PUB = { e: 3, n: 85 };
const INTER_PRIV = { d: 43, n: 85 };

// Bank's keys: p=3,q=29 -> n=87, phi=56, e=5, d=45 (5*45=225=4*56+1)
const BANK_PUB = { e: 5, n: 87 };

// Fake bank uses different keys
const FAKE_PUB = { e: 7, n: 55 };

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('Certificate Authority (CA)', 'A trusted organization that verifies identities and signs digital certificates. Your browser ships with a list of trusted CAs.', 7);
  addTerm('Digital Certificate', 'A public key bundled with identity information, signed by a CA. Proves the key belongs to who it claims.', 7);
  addTerm('Chain of Trust', 'A sequence of certificates from an end entity up to a trusted Root CA, each signed by the next level up.', 7);
  addTerm('Self-Signed Certificate', 'A certificate signed by its own private key. Mathematically valid but provides no third-party identity verification.', 7);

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
  document.getElementById('chapter-title').textContent = `Chapter 7: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'impersonation': renderImpersonation(ws); break;
    case 'ca-signs': renderCASigns(ws); break;
    case 'chain-of-trust': renderChainOfTrust(ws); break;
    case 'self-signed': renderSelfSigned(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Impersonation Problem ===
function renderImpersonation(ws) {
  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);text-align:center">
        <div style="font-size:32px;margin-bottom:8px">\ud83c\udfe6</div>
        <div style="font-weight:600;margin-bottom:8px">Server A: "I'm YourBank"</div>
        <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted)">
          Public Key: e=${BANK_PUB.e}, n=${BANK_PUB.n}
        </div>
        <button class="btn" data-server="a" style="margin-top:12px">Trust Server A</button>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);text-align:center">
        <div style="font-size:32px;margin-bottom:8px">\ud83c\udfe6</div>
        <div style="font-weight:600;margin-bottom:8px">Server B: "I'm YourBank"</div>
        <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted)">
          Public Key: e=${FAKE_PUB.e}, n=${FAKE_PUB.n}
        </div>
        <button class="btn" data-server="b" style="margin-top:12px">Trust Server B</button>
      </div>
    </div>
    <div id="p1-feedback" style="margin-bottom:16px"></div>
    <div id="p1-reveal" style="display:none"></div>
  `;

  let attempts = 0;
  document.querySelectorAll('[data-server]').forEach(btn => {
    btn.addEventListener('click', () => {
      attempts++;
      const fb = document.getElementById('p1-feedback');
      if (attempts === 1) {
        fb.innerHTML = `<div class="feedback-error">\u2717 How did you decide? Both claim to be YourBank. Both have valid-looking public keys. You're guessing.</div>`;
      } else {
        fb.innerHTML = `<div class="feedback-error">\u2717 Exactly the problem. You have no way to verify identity from a public key alone. Any attacker can generate a key pair and claim to be anyone.</div>`;
        const reveal = document.getElementById('p1-reveal');
        reveal.style.display = 'block';
        reveal.innerHTML = `
          <div class="reflection-box fade-in">
            <strong>This is the trust problem.</strong> Public keys prove nothing about identity. You need a trusted third party to vouch for the binding between a key and an identity. That's a Certificate Authority.
          </div>
          <button class="btn btn-success" id="p1-next" style="margin-top:16px">Next: Certificate Authorities \u2192</button>
        `;
        document.getElementById('p1-next').addEventListener('click', () => advancePuzzle());
      }
    });
  });
}

// === Puzzle 2: CA Signs the Bank's Key ===
function renderCASigns(ws) {
  // CA signs "bank's public key" — we use bank's e value as the thing being signed
  // In reality a cert is more complex, but we simplify to signing the public key number
  const bankKeyNum = BANK_PUB.e; // simplified: treat as the value being certified
  const caSig = modPow(bankKeyNum, CA_PRIV.d, CA_PUB.n);
  const recovered = modPow(caSig, CA_PUB.e, CA_PUB.n);

  ws.innerHTML = `
    <div class="io-panel">
      <div class="io-box">
        <span class="io-label">Root CA Public Key <span style="color:var(--success)">(built into your browser)</span></span>
        <div class="io-content" style="color:var(--success)">e = ${CA_PUB.e}, n = ${CA_PUB.n}</div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Bank's Certificate (issued by CA)</div>
      <div style="font-family:var(--font-mono);font-size:13px;line-height:1.8">
        <div>Subject: YourBank</div>
        <div>Public Key: e = ${BANK_PUB.e}, n = ${BANK_PUB.n}</div>
        <div>Issuer: RootCA</div>
        <div>CA Signature: <strong>${caSig}</strong></div>
      </div>
    </div>

    <div style="margin:16px 0">
      <div class="io-label" style="margin-bottom:8px">Verify: Use the CA's public key to check the signature</div>
      <div style="font-family:var(--font-mono);font-size:13px;margin-bottom:8px">
        recovered = signature<sup>e<sub>CA</sub></sup> mod n<sub>CA</sub> = ${caSig}<sup>${CA_PUB.e}</sup> mod ${CA_PUB.n}
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <span style="font-size:13px;color:var(--text-muted)">Result:</span>
        <input type="number" class="number-input" id="p2-answer" style="width:100px">
        <button class="btn btn-primary" id="p2-check">Verify</button>
      </div>
      <div id="p2-feedback" style="margin-top:8px"></div>
    </div>
  `;

  document.getElementById('p2-check').addEventListener('click', () => {
    const answer = parseInt(document.getElementById('p2-answer').value);
    const fb = document.getElementById('p2-feedback');

    if (answer === recovered) {
      const matches = recovered === bankKeyNum;
      fb.innerHTML = `
        <div class="feedback-success">\u2713 ${caSig}<sup>${CA_PUB.e}</sup> mod ${CA_PUB.n} = ${recovered}</div>
        <div class="fade-in" style="margin-top:12px;padding:16px;background:var(--bg-primary);border:1px solid var(--border);border-radius:var(--radius)">
          <div style="color:var(--success)">Recovered value (${recovered}) ${matches ? 'matches' : 'should match'} the bank's certified public key value (${bankKeyNum}).</div>
          <div style="margin-top:8px">\u2713 The CA vouches for this key. The certificate is valid.</div>
        </div>
      `;
      setTimeout(() => advancePuzzle(), 1500);
    } else {
      fb.innerHTML = `<div class="feedback-error">\u2717 Compute ${caSig}<sup>${CA_PUB.e}</sup> mod ${CA_PUB.n}. The result should match the bank's public key value if the certificate is valid.</div>`;
    }
  });
}

// === Puzzle 3: Chain of Trust ===
function renderChainOfTrust(ws) {
  // Root CA signs Intermediate CA's key
  const interKeyNum = INTER_PUB.e;
  const rootSigOnInter = modPow(interKeyNum, CA_PRIV.d, CA_PUB.n);

  // Intermediate CA signs Bank's key
  const bankKeyNum = BANK_PUB.e;
  const interSigOnBank = modPow(bankKeyNum, INTER_PRIV.d, INTER_PUB.n);

  ws.innerHTML = `
    <div style="margin-bottom:16px">
      <div class="io-label" style="margin-bottom:12px">Certificate Chain</div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-family:var(--font-mono);font-size:13px">
        <div style="padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);border:2px solid var(--success);text-align:center">
          <div style="font-weight:600;color:var(--success)">Root CA</div>
          <div style="font-size:11px">e=${CA_PUB.e}, n=${CA_PUB.n}</div>
          <div style="font-size:10px;color:var(--text-muted)">Trusted (in browser)</div>
        </div>
        <div style="font-size:20px;color:var(--text-muted)">\u2192</div>
        <div style="padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);text-align:center">
          <div style="font-weight:600;color:var(--accent)">Intermediate CA</div>
          <div style="font-size:11px">e=${INTER_PUB.e}, n=${INTER_PUB.n}</div>
          <div style="font-size:10px;color:var(--text-muted)">Sig by Root: ${rootSigOnInter}</div>
        </div>
        <div style="font-size:20px;color:var(--text-muted)">\u2192</div>
        <div style="padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);text-align:center">
          <div style="font-weight:600;color:var(--warning)">YourBank</div>
          <div style="font-size:11px">e=${BANK_PUB.e}, n=${BANK_PUB.n}</div>
          <div style="font-size:10px;color:var(--text-muted)">Sig by Inter: ${interSigOnBank}</div>
        </div>
      </div>
    </div>

    <div id="chain-steps">
      <div class="workspace-section" style="margin-bottom:16px">
        <div class="io-label" style="margin-bottom:8px">Step 1: Verify Intermediate CA's cert with Root CA's public key</div>
        <div style="font-family:var(--font-mono);font-size:12px;margin-bottom:8px">${rootSigOnInter}<sup>${CA_PUB.e}</sup> mod ${CA_PUB.n} = ?</div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" class="number-input" id="chain-step1" style="width:80px">
          <button class="btn btn-primary" id="chain-check1">Verify</button>
          <span id="chain-fb1"></span>
        </div>
      </div>
      <div class="workspace-section" id="chain-step2-section" style="display:none;margin-bottom:16px">
        <div class="io-label" style="margin-bottom:8px">Step 2: Verify Bank's cert with Intermediate CA's public key</div>
        <div style="font-family:var(--font-mono);font-size:12px;margin-bottom:8px">${interSigOnBank}<sup>${INTER_PUB.e}</sup> mod ${INTER_PUB.n} = ?</div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" class="number-input" id="chain-step2" style="width:80px">
          <button class="btn btn-primary" id="chain-check2">Verify</button>
          <span id="chain-fb2"></span>
        </div>
      </div>
    </div>
    <div id="chain-complete" style="display:none"></div>
  `;

  const expectedStep1 = modPow(rootSigOnInter, CA_PUB.e, CA_PUB.n);
  const expectedStep2 = modPow(interSigOnBank, INTER_PUB.e, INTER_PUB.n);

  document.getElementById('chain-check1').addEventListener('click', () => {
    const answer = parseInt(document.getElementById('chain-step1').value);
    const fb = document.getElementById('chain-fb1');
    if (answer === expectedStep1) {
      fb.innerHTML = `<span class="feedback-success">\u2713 = ${expectedStep1}, matches Intermediate CA's key (e=${INTER_PUB.e}). Link 1 verified!</span>`;
      document.getElementById('chain-step2-section').style.display = 'block';
    } else {
      fb.innerHTML = `<span class="feedback-error">\u2717 Try again.</span>`;
    }
  });

  document.getElementById('chain-check2').addEventListener('click', () => {
    const answer = parseInt(document.getElementById('chain-step2').value);
    const fb = document.getElementById('chain-fb2');
    if (answer === expectedStep2) {
      fb.innerHTML = `<span class="feedback-success">\u2713 = ${expectedStep2}, matches Bank's key (e=${BANK_PUB.e}). Link 2 verified!</span>`;
      document.getElementById('chain-complete').style.display = 'block';
      document.getElementById('chain-complete').innerHTML = `
        <div class="reflection-box fade-in">
          <strong>The entire chain checks out.</strong> Root CA (trusted) \u2192 Intermediate CA (verified) \u2192 Bank (verified). Each link was confirmed using the issuer's public key. If ANY link fails, the entire chain is untrusted.
        </div>
        <button class="btn btn-success" id="chain-next" style="margin-top:16px">Next: Self-signed certificates \u2192</button>
      `;
      document.getElementById('chain-next').addEventListener('click', () => advancePuzzle());
    } else {
      fb.innerHTML = `<span class="feedback-error">\u2717 Try again.</span>`;
    }
  });
}

// === Puzzle 4: Self-Signed Certificate Warning ===
function renderSelfSigned(ws) {
  // Attacker self-signs: signs their own key with their own private key
  const attackerPub = { e: 7, n: 55 };
  const attackerPriv = { d: 23, n: 55 };
  const selfSig = modPow(attackerPub.e, attackerPriv.d, attackerPub.n);
  const selfVerify = modPow(selfSig, attackerPub.e, attackerPub.n);

  ws.innerHTML = `
    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px;border:2px solid var(--warning)">
      <div style="font-size:24px;margin-bottom:8px">\u26a0</div>
      <div style="font-weight:600;color:var(--warning);margin-bottom:12px">Your connection is not private</div>
      <div style="font-family:var(--font-mono);font-size:13px;line-height:1.8">
        <div>Subject: YourBank</div>
        <div>Public Key: e = ${attackerPub.e}, n = ${attackerPub.n}</div>
        <div>Issuer: <strong style="color:var(--warning)">YourBank</strong> (self-signed!)</div>
        <div>Signature: ${selfSig}</div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Let's verify the signature anyway:</div>
      <div style="font-family:var(--font-mono);font-size:13px">
        <div>${selfSig}<sup>${attackerPub.e}</sup> mod ${attackerPub.n} = ${selfVerify}</div>
        <div style="margin-top:4px;color:var(--success)">\u2713 Signature is mathematically valid! Recovered value (${selfVerify}) matches the key (e=${attackerPub.e}).</div>
      </div>
    </div>

    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
      <div style="margin-bottom:12px">The signature is valid. Should you trust this certificate?</div>
      <div style="display:flex;gap:8px">
        <button class="btn" data-trust="yes">Yes, the math checks out</button>
        <button class="btn" data-trust="no">No, it proves nothing</button>
      </div>
      <div id="p4-feedback" style="margin-top:8px"></div>
    </div>
  `;

  document.querySelectorAll('[data-trust]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fb = document.getElementById('p4-feedback');
      if (btn.dataset.trust === 'no') {
        fb.innerHTML = '<div class="feedback-success">\u2713 Correct! A self-signed certificate proves the signer has the private key — but ANYONE can generate a key pair and sign their own cert. It says "trust me because I say so." Without a trusted CA in the chain, you have no assurance of identity.</div>';
        feedback('success', 'Certificates bind identity to public keys. Trust flows from CAs you already trust.');
        showReflection('<strong>Trust is not just math — it\'s infrastructure.</strong> Your browser ships with ~100 trusted Root CA certificates. Every HTTPS connection you make relies on this chain of trust. When you see a padlock icon, it means: a CA vouched for this server\'s identity, and the chain verified all the way up to a root you trust.');
        unlockTool({ id: 'cert-verify', name: 'Certificate Verification', description: 'Verify certificate chains and CA signatures' });
        addKey({ id: 'ca-root-key', name: 'CA Root Key', description: 'Trusted Root Certificate Authority public key' });
        showChapterComplete();
      } else {
        fb.innerHTML = '<div class="feedback-error">\u2717 Valid math doesn\'t mean valid identity. I can sign my own certificate claiming to be anyone. Who verified my claim?</div>';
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
      <h2>\u2713 Chapter 7 Complete</h2>
      <div class="lesson">
        <p>Certificates bind public keys to identities. Trust flows through a chain from Root CAs to end entities.</p>
        <p style="margin-top:12px">You've now mastered the building blocks of secure web communication: encryption, signatures, and certificates. Next: <strong>SSH keys</strong> — applying these concepts to authenticate yourself to servers without passwords.</p>
      </div>
      <button class="btn btn-primary" id="ch7-next" style="margin-top:24px">Continue to Chapter 8 \u2192</button>
    </div>
  `;
  document.getElementById('ch7-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 8 }));
  });
}
