// Chapter 10: GPG
// Sign, encrypt, and verify messages — combining everything

import { toBase64, fromBase64, sha256, modPow } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 10,
  title: 'GPG',
  act: 'III',
  threat: 'Send a message that\'s both secret AND provably from you',
};

const PUZZLES = [
  {
    id: 'full-workflow',
    title: 'Sign, Encrypt, Decrypt, Verify',
    narrative: `GPG (GNU Privacy Guard) combines everything you've learned. To send a message that's <strong>secret</strong> (only the recipient can read it) and <strong>authentic</strong> (provably from you), you: 1) sign with your private key, 2) encrypt with the recipient's public key. The recipient: 1) decrypts with their private key, 2) verifies the signature with your public key. Four keys, one workflow.`,
    instructions: `Walk through the full GPG workflow: compose, sign, encrypt, send, decrypt, verify.`,
  },
  {
    id: 'tool-selection',
    title: 'Choose Your Tool',
    narrative: `Not every situation needs the same tools. Sometimes you only need encryption (confidentiality). Sometimes you only need a signature (authenticity). Sometimes you need both. And sometimes a simple hash is enough (integrity check). Knowing which tool fits which scenario is the real skill.`,
    instructions: `For each scenario, choose the right cryptographic operation.`,
  },
  {
    id: 'web-of-trust',
    title: 'Web of Trust',
    narrative: `In HTTPS (Chapter 7), a Certificate Authority vouches for identities. GPG uses a different model: the <strong>Web of Trust</strong>. Instead of one central authority, people sign each other's public keys. If you trust Alice, and Alice signed Bob's key, you can trust Bob's key. Trust is transitive and decentralized.`,
    instructions: `Build a trust path from you to a stranger through mutual contacts.`,
  },
];

// Demo keys: small RSA for educational purposes
// Alice: p=7,q=11 -> n=77, phi=60, e=13, d=37
// Bob: p=11,q=13 -> n=143, phi=120, e=7, d=103
const ALICE = { name: 'Alice', pub: { e: 13, n: 77 }, priv: { d: 37, n: 77 } };
const BOB = { name: 'Bob', pub: { e: 7, n: 143 }, priv: { d: 103, n: 143 } };

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('GPG / PGP', 'GNU Privacy Guard (GPG) is a free implementation of the OpenPGP standard. It provides encryption and digital signatures for data and communications using public-key cryptography.', 10);
  addTerm('Web of Trust', 'A decentralized trust model where users sign each other\'s public keys to vouch for their identity. Trust is transitive: if you trust Alice and Alice signed Bob\'s key, you can trust Bob.', 10);
  addTerm('Key Server', 'A public directory where people upload their GPG public keys so others can find and download them. Anyone can upload, but key validity depends on signatures from people you trust.', 10);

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
  document.getElementById('chapter-title').textContent = `Chapter 10: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'full-workflow': renderFullWorkflow(ws); break;
    case 'tool-selection': renderToolSelection(ws); break;
    case 'web-of-trust': renderWebOfTrust(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Full GPG Workflow ===
function renderFullWorkflow(ws) {
  const message = 'Meet at noon';

  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:8px;color:var(--accent)">Alice (Sender)</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Private key: d=${ALICE.priv.d}, n=${ALICE.pub.n}</div>
        <div style="font-size:12px;color:var(--text-muted)">Has Bob's public key: e=${BOB.pub.e}, n=${BOB.pub.n}</div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:8px;color:var(--accent)">Bob (Recipient)</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Private key: d=${BOB.priv.d}, n=${BOB.pub.n}</div>
        <div style="font-size:12px;color:var(--text-muted)">Has Alice's public key: e=${ALICE.pub.e}, n=${ALICE.pub.n}</div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Message</div>
      <div style="font-family:var(--font-mono);font-size:14px;padding:8px;background:var(--bg-primary);border-radius:4px">"${message}"</div>
    </div>

    <div id="gpg-steps" style="display:flex;flex-direction:column;gap:8px"></div>
    <div id="gpg-interact" style="margin-top:16px"></div>
  `;

  // We use a simple numeric representation: sum of char codes mod n
  const msgNum = Array.from(message).reduce((s, c) => s + c.charCodeAt(0), 0) % ALICE.pub.n;

  const steps = [
    {
      label: 'Step 1: Alice signs with her private key',
      question: `To sign, Alice computes: signature = message<sup>${ALICE.priv.d}</sup> mod ${ALICE.pub.n}. Using message value ${msgNum}, what is the signature?`,
      answer: modPow(msgNum, ALICE.priv.d, ALICE.pub.n),
      hint: `Compute ${msgNum}<sup>${ALICE.priv.d}</sup> mod ${ALICE.pub.n}`,
      explanation: 'Alice signs with her PRIVATE key. Only she can create this signature.',
    },
    {
      label: 'Step 2: Alice encrypts with Bob\'s public key',
      question: `To encrypt, Alice computes: ciphertext = message<sup>${BOB.pub.e}</sup> mod ${BOB.pub.n}. Using message value ${msgNum}, what is the ciphertext?`,
      answer: modPow(msgNum, BOB.pub.e, BOB.pub.n),
      hint: `Compute ${msgNum}<sup>${BOB.pub.e}</sup> mod ${BOB.pub.n}`,
      explanation: 'Encrypted with Bob\'s PUBLIC key. Only Bob can decrypt it.',
    },
  ];

  const signature = modPow(msgNum, ALICE.priv.d, ALICE.pub.n);
  const ciphertext = modPow(msgNum, BOB.pub.e, BOB.pub.n);

  let stepIndex = 0;

  function showStep() {
    if (stepIndex >= steps.length) {
      showReceive();
      return;
    }

    const step = steps[stepIndex];
    const interact = document.getElementById('gpg-interact');
    interact.innerHTML = `
      <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:8px">${step.label}</div>
        <div style="margin-bottom:8px">${step.question}</div>
        <div class="hint-callout" style="margin-bottom:8px;font-size:12px">${step.hint}</div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" class="number-input" id="step-answer" style="width:100px">
          <button class="btn btn-primary" id="step-check">Check</button>
        </div>
        <div id="step-feedback" style="margin-top:8px"></div>
      </div>
    `;

    document.getElementById('step-check').addEventListener('click', () => {
      const answer = parseInt(document.getElementById('step-answer').value);
      const fb = document.getElementById('step-feedback');
      if (answer === step.answer) {
        fb.innerHTML = `<div class="feedback-success">\u2713 ${step.explanation}</div>`;
        const stepsEl = document.getElementById('gpg-steps');
        const div = document.createElement('div');
        div.className = 'fade-in';
        div.style.cssText = 'padding:10px;background:var(--bg-tertiary);border-radius:var(--radius);font-size:13px;border-left:3px solid var(--success)';
        div.innerHTML = `<strong>${step.label}</strong> — Result: ${step.answer}`;
        stepsEl.appendChild(div);
        stepIndex++;
        setTimeout(showStep, 800);
      } else {
        fb.innerHTML = `<div class="feedback-error">\u2717 Not quite. ${step.hint}</div>`;
      }
    });
  }

  function showReceive() {
    const interact = document.getElementById('gpg-interact');
    interact.innerHTML = `
      <div class="fade-in" style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px;text-align:center">
        <div style="font-size:24px;margin-bottom:8px">\ud83d\udce8</div>
        <div>Alice sends the encrypted message and signature to Bob</div>
      </div>

      <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:12px">Bob's Turn: Decrypt & Verify</div>

        <div style="margin-bottom:16px">
          <div style="margin-bottom:8px">Step 3: Bob decrypts with his private key: ${ciphertext}<sup>${BOB.priv.d}</sup> mod ${BOB.pub.n} = ?</div>
          <div style="display:flex;align-items:center;gap:8px">
            <input type="number" class="number-input" id="decrypt-answer" style="width:100px">
            <button class="btn btn-primary" id="decrypt-check">Decrypt</button>
          </div>
          <div id="decrypt-feedback" style="margin-top:8px"></div>
        </div>

        <div id="verify-section" style="display:none">
          <div style="margin-bottom:8px">Step 4: Bob verifies Alice's signature: ${signature}<sup>${ALICE.pub.e}</sup> mod ${ALICE.pub.n} = ?</div>
          <div style="display:flex;align-items:center;gap:8px">
            <input type="number" class="number-input" id="verify-answer" style="width:100px">
            <button class="btn btn-primary" id="verify-check">Verify</button>
          </div>
          <div id="verify-feedback" style="margin-top:8px"></div>
        </div>
      </div>
    `;

    const decryptedValue = modPow(ciphertext, BOB.priv.d, BOB.pub.n);
    const verifiedValue = modPow(signature, ALICE.pub.e, ALICE.pub.n);

    document.getElementById('decrypt-check').addEventListener('click', () => {
      const answer = parseInt(document.getElementById('decrypt-answer').value);
      const fb = document.getElementById('decrypt-feedback');
      if (answer === decryptedValue) {
        fb.innerHTML = `<div class="feedback-success">\u2713 Decrypted to ${decryptedValue} — the original message value! Only Bob's private key could do this.</div>`;
        document.getElementById('verify-section').style.display = 'block';

        const stepsEl = document.getElementById('gpg-steps');
        const div = document.createElement('div');
        div.className = 'fade-in';
        div.style.cssText = 'padding:10px;background:var(--bg-tertiary);border-radius:var(--radius);font-size:13px;border-left:3px solid var(--success)';
        div.innerHTML = `<strong>Step 3: Bob decrypts</strong> — Result: ${decryptedValue}`;
        stepsEl.appendChild(div);
      } else {
        fb.innerHTML = `<div class="feedback-error">\u2717 Compute ${ciphertext}<sup>${BOB.priv.d}</sup> mod ${BOB.pub.n}</div>`;
      }
    });

    document.getElementById('verify-check').addEventListener('click', () => {
      const answer = parseInt(document.getElementById('verify-answer').value);
      const fb = document.getElementById('verify-feedback');
      if (answer === verifiedValue) {
        fb.innerHTML = `<div class="feedback-success">\u2713 Signature verifies to ${verifiedValue} — matches the message! This proves Alice sent it.</div>`;

        const stepsEl = document.getElementById('gpg-steps');
        const div = document.createElement('div');
        div.className = 'fade-in';
        div.style.cssText = 'padding:10px;background:var(--bg-tertiary);border-radius:var(--radius);font-size:13px;border-left:3px solid var(--success)';
        div.innerHTML = `<strong>Step 4: Bob verifies signature</strong> — Result: ${verifiedValue} = ${msgNum} \u2713`;
        stepsEl.appendChild(div);

        setTimeout(() => advancePuzzle(), 1200);
      } else {
        fb.innerHTML = `<div class="feedback-error">\u2717 Compute ${signature}<sup>${ALICE.pub.e}</sup> mod ${ALICE.pub.n}</div>`;
      }
    });
  }

  showStep();
}

// === Puzzle 2: Tool Selection ===
function renderToolSelection(ws) {
  const scenarios = [
    {
      text: 'You\'re posting an open-source release. Everyone should be able to read it, but they need to verify it came from you.',
      answer: 'sign',
      explanation: 'Public content that needs authenticity = sign only. No encryption needed since it\'s public.',
    },
    {
      text: 'You\'re sending your tax documents to your accountant. Only they should read it, and they don\'t need to verify it\'s from you (they know your email).',
      answer: 'encrypt',
      explanation: 'Confidential content where identity is established through other means = encrypt only.',
    },
    {
      text: 'You\'re a whistleblower sending classified documents to a journalist. The content must be secret AND the journalist needs to verify your identity later.',
      answer: 'both',
      explanation: 'Secret content + identity verification = sign AND encrypt. The journalist needs confidentiality and proof of source.',
    },
    {
      text: 'You\'re downloading a Linux ISO and want to make sure the file wasn\'t corrupted or tampered with during download.',
      answer: 'hash',
      explanation: 'Integrity check of a public file = just a hash. You compare the hash you compute with the one published on the website.',
    },
    {
      text: 'You\'re sending a signed contract to a business partner. They need to read it, and both parties need proof of who signed.',
      answer: 'sign',
      explanation: 'The contract isn\'t secret (both parties have it), but authenticity and non-repudiation matter = sign only.',
    },
  ];

  let answered = 0;

  ws.innerHTML = `
    <div id="scenarios-list" style="display:flex;flex-direction:column;gap:12px">
      ${scenarios.map((s, i) => `
        <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)" id="scenario-${i}">
          <div style="margin-bottom:12px;font-size:14px">${i + 1}. ${s.text}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button class="btn" data-scenario="${i}" data-choice="encrypt">Encrypt Only</button>
            <button class="btn" data-scenario="${i}" data-choice="sign">Sign Only</button>
            <button class="btn" data-scenario="${i}" data-choice="both">Sign + Encrypt</button>
            <button class="btn" data-scenario="${i}" data-choice="hash">Just Hash</button>
          </div>
          <div id="scenario-fb-${i}" style="margin-top:8px"></div>
        </div>
      `).join('')}
    </div>
  `;

  document.querySelectorAll('[data-scenario]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = parseInt(btn.dataset.scenario);
      const choice = btn.dataset.choice;
      const scenario = scenarios[i];
      const fb = document.getElementById(`scenario-fb-${i}`);
      const container = document.getElementById(`scenario-${i}`);

      if (container.dataset.answered) return;

      if (choice === scenario.answer) {
        container.dataset.answered = 'true';
        fb.innerHTML = `<div class="feedback-success">\u2713 ${scenario.explanation}</div>`;
        btn.classList.add('btn-success');
        document.querySelectorAll(`[data-scenario="${i}"]`).forEach(b => b.disabled = true);
        answered++;
        if (answered === scenarios.length) {
          setTimeout(() => advancePuzzle(), 1000);
        }
      } else {
        fb.innerHTML = `<div class="feedback-error">\u2717 Think about what needs protecting: confidentiality, authenticity, or both?</div>`;
      }
    });
  });
}

// === Puzzle 3: Web of Trust ===
function renderWebOfTrust(ws) {
  const people = [
    { id: 'you', name: 'You', x: 50, y: 200 },
    { id: 'alice', name: 'Alice', x: 200, y: 100 },
    { id: 'bob', name: 'Bob', x: 200, y: 300 },
    { id: 'carol', name: 'Carol', x: 350, y: 50 },
    { id: 'dave', name: 'Dave', x: 350, y: 200 },
    { id: 'eve', name: 'Eve', x: 350, y: 350 },
    { id: 'frank', name: 'Frank', x: 500, y: 200 },
  ];

  // Trust edges (A signed B's key)
  const signatures = [
    ['you', 'alice'], ['you', 'bob'],
    ['alice', 'carol'], ['alice', 'dave'],
    ['bob', 'dave'], ['bob', 'eve'],
    ['carol', 'frank'], ['dave', 'frank'],
  ];

  ws.innerHTML = `
    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Trust Network</div>
      <div style="font-size:13px;color:var(--text-muted);margin-bottom:12px">
        An arrow from A to B means "A has signed B's key" (A vouches for B). Find a trust path from You to Frank.
      </div>
      <svg id="trust-graph" width="580" height="400" style="width:100%;max-width:580px;display:block;margin:0 auto">
        <!-- Arrows -->
        ${signatures.map(([from, to]) => {
          const f = people.find(p => p.id === from);
          const t = people.find(p => p.id === to);
          return `<line x1="${f.x + 30}" y1="${f.y + 15}" x2="${t.x}" y2="${t.y + 15}" stroke="var(--text-muted)" stroke-width="1.5" opacity="0.4" data-edge="${from}-${to}" marker-end="url(#arrowhead)"/>`;
        }).join('')}
        <defs>
          <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="var(--text-muted)"/>
          </marker>
          <marker id="arrowhead-active" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="var(--success)"/>
          </marker>
        </defs>
        <!-- Nodes -->
        ${people.map(p => `
          <g class="trust-node" data-person="${p.id}" style="cursor:pointer">
            <circle cx="${p.x + 15}" cy="${p.y + 15}" r="20" fill="var(--bg-primary)" stroke="var(--accent)" stroke-width="2" data-node="${p.id}"/>
            <text x="${p.x + 15}" y="${p.y + 20}" text-anchor="middle" fill="var(--text-primary)" font-size="11">${p.name}</text>
          </g>
        `).join('')}
      </svg>
    </div>

    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius);margin-bottom:16px">
      <div style="margin-bottom:8px">Click the people in order to build a trust path from <strong>You</strong> to <strong>Frank</strong>:</div>
      <div id="trust-path" style="font-family:var(--font-mono);font-size:14px;min-height:24px;margin-bottom:8px;color:var(--accent)">You</div>
      <div style="display:flex;gap:8px">
        <button class="btn" id="trust-reset">Reset Path</button>
        <button class="btn btn-primary" id="trust-check">Verify Path</button>
      </div>
      <div id="trust-feedback" style="margin-top:8px"></div>
    </div>
  `;

  let path = ['you'];

  function updatePathDisplay() {
    document.getElementById('trust-path').textContent = path.map(id => people.find(p => p.id === id).name).join(' \u2192 ');

    // Highlight active nodes and edges
    document.querySelectorAll('[data-node]').forEach(node => {
      const id = node.dataset.node;
      node.setAttribute('stroke', path.includes(id) ? 'var(--success)' : 'var(--accent)');
      node.setAttribute('stroke-width', path.includes(id) ? '3' : '2');
    });

    signatures.forEach(([from, to]) => {
      const edge = document.querySelector(`[data-edge="${from}-${to}"]`);
      const fromIdx = path.indexOf(from);
      const toIdx = path.indexOf(to);
      const active = fromIdx !== -1 && toIdx === fromIdx + 1;
      edge.setAttribute('stroke', active ? 'var(--success)' : 'var(--text-muted)');
      edge.setAttribute('stroke-width', active ? '3' : '1.5');
      edge.setAttribute('opacity', active ? '1' : '0.4');
      edge.setAttribute('marker-end', active ? 'url(#arrowhead-active)' : 'url(#arrowhead)');
    });
  }

  document.querySelectorAll('.trust-node').forEach(node => {
    node.addEventListener('click', () => {
      const person = node.dataset.person;
      if (person === 'you') return;
      if (path.includes(person)) return;

      const last = path[path.length - 1];
      const hasEdge = signatures.some(([from, to]) => from === last && to === person);
      if (!hasEdge) {
        document.getElementById('trust-feedback').innerHTML = `<div class="feedback-error">\u2717 ${people.find(p => p.id === last).name} hasn't signed ${people.find(p => p.id === person).name}'s key. No trust link exists.</div>`;
        return;
      }

      path.push(person);
      document.getElementById('trust-feedback').innerHTML = '';
      updatePathDisplay();
    });
  });

  document.getElementById('trust-reset').addEventListener('click', () => {
    path = ['you'];
    document.getElementById('trust-feedback').innerHTML = '';
    updatePathDisplay();
  });

  document.getElementById('trust-check').addEventListener('click', () => {
    const fb = document.getElementById('trust-feedback');
    if (path[path.length - 1] !== 'frank') {
      fb.innerHTML = '<div class="feedback-error">\u2717 The path must end at Frank. Keep clicking people to extend the chain.</div>';
      return;
    }

    // Verify each step has a signature edge
    let valid = true;
    for (let i = 0; i < path.length - 1; i++) {
      if (!signatures.some(([from, to]) => from === path[i] && to === path[i + 1])) {
        valid = false;
        break;
      }
    }

    if (valid) {
      const pathNames = path.map(id => people.find(p => p.id === id).name).join(' \u2192 ');
      fb.innerHTML = `<div class="feedback-success">\u2713 Valid trust path: ${pathNames}. Each person vouches for the next, creating a chain of trust without any central authority.</div>`;
      setTimeout(() => {
        feedbackMsg('success', 'GPG combines signing and encryption for messages that are both secret and authentic. The Web of Trust replaces central authorities with peer verification.');
        showReflection('<strong>GPG is the culmination of everything in Act III.</strong> Hashing (integrity), public-key encryption (confidentiality), digital signatures (authenticity), and trust models (identity) — all combined into one tool. The Web of Trust shows that trust doesn\'t require a central authority; it can emerge from a network of individual decisions.');
        unlockTool({ id: 'gpg', name: 'GPG', description: 'Sign and encrypt messages using public-key cryptography' });
        addKey({ id: 'gpg-keypair', name: 'GPG Keypair', description: 'Your GPG public/private key pair for signing and encryption' });
        showChapterComplete();
      }, 800);
    } else {
      fb.innerHTML = '<div class="feedback-error">\u2717 Invalid path. Each step must follow a trust edge (someone who signed the next person\'s key).</div>';
    }
  });

  updatePathDisplay();
}

function feedbackMsg(type, msg) {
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
      <h2>\u2713 Chapter 10 Complete</h2>
      <div class="lesson">
        <p>GPG combines encryption and signing into a single workflow. The Web of Trust proves identity without central authorities.</p>
        <p style="margin-top:12px">But what happens when there's no authority at all — not even a web of trusted peers? How do you maintain a tamper-proof record with no one in charge?</p>
      </div>
      <button class="btn btn-primary" id="ch10-next" style="margin-top:24px">Continue to Chapter 11 \u2192</button>
    </div>
  `;
  document.getElementById('ch10-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 11 }));
  });
}
