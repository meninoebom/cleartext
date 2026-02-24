// Chapter 8: SSH Keys
// Applying public/private keys to server authentication

import { modPow } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 8,
  title: 'SSH Keys',
  act: 'III',
  threat: 'Passwords can be guessed or stolen',
};

const PUZZLES = [
  {
    id: 'keygen',
    title: 'Generate & Deploy',
    narrative: `SSH key authentication replaces passwords with a key pair. You generate a pair on your machine, then copy the <strong>public key</strong> to the server's <code>authorized_keys</code> file. The private key never leaves your machine. This is the same public/private key concept from Chapter 5, applied to login.`,
    instructions: `Generate a key pair and place the public key on the server.`,
  },
  {
    id: 'challenge-response',
    title: 'Challenge-Response',
    narrative: `When you connect, the server doesn't ask for a password. Instead, it generates a random <strong>challenge</strong> number, encrypts it with your public key, and sends it to you. Only your private key can decrypt it. You send back the answer — proving you hold the private key without ever revealing it.`,
    instructions: `The server sends an encrypted challenge. Decrypt it with your private key to authenticate.`,
  },
  {
    id: 'brute-force',
    title: 'Password vs Key Auth',
    narrative: `Passwords are vulnerable to brute-force attacks. A common 8-character password has roughly 200 billion possibilities — crackable in hours with modern hardware. An SSH key (2048-bit RSA) has 2<sup>2048</sup> possibilities. Let's compare the two.`,
    instructions: `Watch a simulated brute-force attack against both authentication methods.`,
  },
  {
    id: 'passphrase',
    title: 'Passphrase Protection',
    narrative: `Your private key file sits on disk. If someone steals your laptop, they get the file. The defense: encrypt the private key itself with a <strong>passphrase</strong>. Now an attacker needs both the file AND the passphrase. This is <strong>two-factor security</strong>: something you have (the key file) + something you know (the passphrase).`,
    instructions: `Explore how a passphrase protects the private key — and what happens without one.`,
  },
];

// SSH demo keys: p=7,q=11 -> n=77, phi=60, e=13, d=37
const SSH_PUB = { e: 13, n: 77 };
const SSH_PRIV = { d: 37, n: 77 };

let currentPuzzle = 0;

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;

  addTerm('SSH (Secure Shell)', 'A protocol for secure remote login and command execution. Uses public-key cryptography for authentication and encryption.', 8);
  addTerm('authorized_keys', 'A file on a server listing public keys that are permitted to log in. The server checks incoming connections against these keys.', 8);
  addTerm('Challenge-Response', 'An authentication method where the server sends a random challenge encrypted with your public key. Only the correct private key can decrypt it.', 8);
  addTerm('Passphrase', 'A password used to encrypt a private key file at rest. Provides a second layer of protection if the key file is stolen.', 8);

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
  document.getElementById('chapter-title').textContent = `Chapter 8: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'keygen': renderKeygen(ws); break;
    case 'challenge-response': renderChallengeResponse(ws); break;
    case 'brute-force': renderBruteForce(ws); break;
    case 'passphrase': renderPassphrase(ws); break;
  }
  renderNav();
}

// === Puzzle 1: Generate & Deploy ===
function renderKeygen(ws) {
  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:12px;color:var(--accent)">Your Machine</div>
        <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);margin-bottom:12px">$ ssh-keygen -t rsa</div>
        <div id="keygen-local" style="min-height:60px"></div>
        <button class="btn btn-primary" id="keygen-btn" style="margin-top:12px">Generate Key Pair</button>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="font-weight:600;margin-bottom:12px;color:var(--accent)">Remote Server</div>
        <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);margin-bottom:12px">~/.ssh/authorized_keys</div>
        <div id="keygen-remote" style="min-height:60px;font-family:var(--font-mono);font-size:13px;color:var(--text-muted)">
          (empty - no keys authorized)
        </div>
        <button class="btn" id="deploy-btn" style="margin-top:12px;display:none">Copy Public Key to Server</button>
      </div>
    </div>
    <div id="keygen-quiz" style="display:none"></div>
  `;

  let generated = false;
  let deployed = false;

  document.getElementById('keygen-btn').addEventListener('click', () => {
    if (generated) return;
    generated = true;
    const local = document.getElementById('keygen-local');
    local.innerHTML = `
      <div class="fade-in" style="font-family:var(--font-mono);font-size:12px;line-height:1.8">
        <div style="color:var(--danger)">Private key (id_rsa):</div>
        <div style="padding:6px;background:var(--bg-primary);border-radius:4px;margin:4px 0">d=${SSH_PRIV.d}, n=${SSH_PUB.n}</div>
        <div style="color:var(--success)">Public key (id_rsa.pub):</div>
        <div style="padding:6px;background:var(--bg-primary);border-radius:4px;margin:4px 0">e=${SSH_PUB.e}, n=${SSH_PUB.n}</div>
      </div>
    `;
    document.getElementById('deploy-btn').style.display = 'inline-block';
    document.getElementById('keygen-btn').disabled = true;
    document.getElementById('keygen-btn').textContent = 'Generated';
  });

  document.getElementById('deploy-btn').addEventListener('click', () => {
    if (deployed) return;
    deployed = true;
    const remote = document.getElementById('keygen-remote');
    remote.innerHTML = `
      <div class="fade-in" style="font-family:var(--font-mono);font-size:12px;color:var(--success)">
        ssh-rsa e=${SSH_PUB.e},n=${SSH_PUB.n} user@local
      </div>
    `;
    document.getElementById('deploy-btn').disabled = true;
    document.getElementById('deploy-btn').textContent = 'Deployed';

    const quiz = document.getElementById('keygen-quiz');
    quiz.style.display = 'block';
    quiz.innerHTML = `
      <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div style="margin-bottom:12px">Which key did you copy to the server?</div>
        <div style="display:flex;gap:8px">
          <button class="btn" data-key="public">Public key only</button>
          <button class="btn" data-key="private">Private key</button>
          <button class="btn" data-key="both">Both keys</button>
        </div>
        <div id="keygen-feedback" style="margin-top:8px"></div>
      </div>
    `;

    quiz.querySelectorAll('[data-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fb = document.getElementById('keygen-feedback');
        if (btn.dataset.key === 'public') {
          fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Only the public key goes to the server. The private key NEVER leaves your machine. The server uses your public key to create challenges only you can answer.</div>';
          setTimeout(() => advancePuzzle(), 1200);
        } else if (btn.dataset.key === 'private') {
          fb.innerHTML = '<div class="feedback-error">\u2717 Never! The private key stays on your machine. Sending it to the server would defeat the entire purpose.</div>';
        } else {
          fb.innerHTML = '<div class="feedback-error">\u2717 Only the public key goes to the server. The private key must stay local.</div>';
        }
      });
    });
  });
}

// === Puzzle 2: Challenge-Response ===
function renderChallengeResponse(ws) {
  const challenge = 42;
  const encryptedChallenge = modPow(challenge, SSH_PUB.e, SSH_PUB.n);

  ws.innerHTML = `
    <div id="cr-steps" style="max-width:500px;margin:0 auto"></div>
    <div id="cr-interact" style="display:none;margin-top:16px"></div>
  `;

  const steps = [
    { icon: '\ud83d\udcbb', text: 'You connect: <code>ssh user@server</code>', actor: 'You' },
    { icon: '\ud83d\udda5\ufe0f', text: `Server looks up your public key (e=${SSH_PUB.e}, n=${SSH_PUB.n})`, actor: 'Server' },
    { icon: '\ud83c\udfb2', text: `Server generates random challenge: <strong>${challenge}</strong>`, actor: 'Server' },
    { icon: '\ud83d\udd10', text: `Server encrypts challenge: ${challenge}<sup>${SSH_PUB.e}</sup> mod ${SSH_PUB.n} = <strong>${encryptedChallenge}</strong>`, actor: 'Server' },
    { icon: '\ud83d\udce8', text: `Server sends encrypted challenge: <strong>${encryptedChallenge}</strong>`, actor: 'Server' },
  ];

  const stepsEl = document.getElementById('cr-steps');
  let shown = 0;

  function showNextStep() {
    if (shown >= steps.length) {
      showInteraction();
      return;
    }
    const s = steps[shown];
    const div = document.createElement('div');
    div.className = 'fade-in';
    div.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:8px;';
    div.innerHTML = `
      <span style="font-size:24px">${s.icon}</span>
      <div>
        <div style="font-size:11px;color:var(--text-muted)">${s.actor}</div>
        <div style="font-size:14px">${s.text}</div>
      </div>
    `;
    stepsEl.appendChild(div);
    shown++;
    setTimeout(showNextStep, 700);
  }

  showNextStep();

  function showInteraction() {
    const interact = document.getElementById('cr-interact');
    interact.style.display = 'block';
    interact.innerHTML = `
      <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div class="io-label" style="margin-bottom:8px">Your turn: Decrypt the challenge with your private key</div>
        <div style="font-family:var(--font-mono);font-size:13px;margin-bottom:8px">${encryptedChallenge}<sup>${SSH_PRIV.d}</sup> mod ${SSH_PUB.n} = ?</div>
        <div style="display:flex;align-items:center;gap:8px">
          <input type="number" class="number-input" id="cr-answer" style="width:100px">
          <button class="btn btn-primary" id="cr-check">Send Response</button>
        </div>
        <div id="cr-feedback" style="margin-top:8px"></div>
      </div>
    `;

    document.getElementById('cr-check').addEventListener('click', () => {
      const answer = parseInt(document.getElementById('cr-answer').value);
      const fb = document.getElementById('cr-feedback');

      if (answer === challenge) {
        fb.innerHTML = `
          <div class="feedback-success">\u2713 Decrypted challenge: ${challenge}. Server confirms the match!</div>
          <div class="fade-in" style="margin-top:12px;padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);display:flex;align-items:center;gap:12px">
            <span style="font-size:24px">\ud83d\udd13</span>
            <div>
              <div style="color:var(--success);font-weight:600">Authentication successful</div>
              <div style="font-size:13px;color:var(--text-muted)">You proved you hold the private key without ever sending it</div>
            </div>
          </div>
        `;
        setTimeout(() => advancePuzzle(), 1500);
      } else {
        fb.innerHTML = `<div class="feedback-error">\u2717 That's not right. Compute ${encryptedChallenge}<sup>${SSH_PRIV.d}</sup> mod ${SSH_PUB.n}.</div>`;
      }
    });
  }
}

// === Puzzle 3: Brute Force Comparison ===
function renderBruteForce(ws) {
  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--danger)">
        <div style="font-weight:600;color:var(--danger);margin-bottom:12px">Password Auth</div>
        <div style="font-size:13px;line-height:1.6">
          <div>8-char password (a-z, A-Z, 0-9)</div>
          <div style="font-family:var(--font-mono);margin:8px 0">62<sup>8</sup> = ~218 trillion combos</div>
          <div style="color:var(--text-muted)">At 10 billion guesses/sec:</div>
          <div style="font-family:var(--font-mono);color:var(--danger)">~6 hours to crack</div>
        </div>
        <div id="bf-password" style="margin-top:12px">
          <div style="height:8px;background:var(--bg-primary);border-radius:4px;overflow:hidden">
            <div id="bf-pw-bar" style="height:100%;width:0;background:var(--danger);transition:width 3s ease-out"></div>
          </div>
          <div id="bf-pw-label" style="font-size:11px;color:var(--text-muted);margin-top:4px"></div>
        </div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--success)">
        <div style="font-weight:600;color:var(--success);margin-bottom:12px">SSH Key Auth (2048-bit)</div>
        <div style="font-size:13px;line-height:1.6">
          <div>2048-bit RSA key</div>
          <div style="font-family:var(--font-mono);margin:8px 0">2<sup>2048</sup> possibilities</div>
          <div style="color:var(--text-muted)">At 10 billion guesses/sec:</div>
          <div style="font-family:var(--font-mono);color:var(--success)">~10<sup>590</sup> years</div>
        </div>
        <div id="bf-key" style="margin-top:12px">
          <div style="height:8px;background:var(--bg-primary);border-radius:4px;overflow:hidden">
            <div id="bf-key-bar" style="height:100%;width:0;background:var(--success);transition:width 3s ease-out"></div>
          </div>
          <div id="bf-key-label" style="font-size:11px;color:var(--text-muted);margin-top:4px"></div>
        </div>
      </div>
    </div>

    <button class="btn btn-primary" id="bf-start" style="margin-bottom:16px">Simulate Brute Force Attack</button>
    <div id="bf-result" style="display:none"></div>
  `;

  document.getElementById('bf-start').addEventListener('click', () => {
    document.getElementById('bf-start').disabled = true;

    // Animate password bar quickly to 100%
    const pwBar = document.getElementById('bf-pw-bar');
    const pwLabel = document.getElementById('bf-pw-label');
    pwBar.style.width = '100%';
    pwLabel.textContent = 'Cracked in ~6 hours';

    // Animate key bar to essentially 0%
    const keyBar = document.getElementById('bf-key-bar');
    const keyLabel = document.getElementById('bf-key-label');
    setTimeout(() => {
      keyBar.style.width = '0.01%';
      keyLabel.textContent = '0.000...001% after age of universe';
    }, 500);

    setTimeout(() => {
      const result = document.getElementById('bf-result');
      result.style.display = 'block';
      result.innerHTML = `
        <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
          <div style="margin-bottom:12px">The age of the universe is ~14 billion years. How does the SSH key crack time compare?</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button class="btn" data-answer="thousands">Thousands of times longer</button>
            <button class="btn" data-answer="incomprehensible">Incomprehensibly longer</button>
            <button class="btn" data-answer="similar">About the same</button>
          </div>
          <div id="bf-feedback" style="margin-top:8px"></div>
        </div>
      `;

      result.querySelectorAll('[data-answer]').forEach(btn => {
        btn.addEventListener('click', () => {
          const fb = document.getElementById('bf-feedback');
          if (btn.dataset.answer === 'incomprehensible') {
            fb.innerHTML = '<div class="feedback-success">\u2713 Correct! 10<sup>590</sup> years vs 10<sup>10</sup> years. The difference has 580 zeros. There aren\'t enough atoms in the observable universe to count the difference. SSH keys are not brute-forceable.</div>';
            setTimeout(() => advancePuzzle(), 1500);
          } else if (btn.dataset.answer === 'thousands') {
            fb.innerHTML = '<div class="feedback-error">\u2717 Much more than thousands. Think about the scale of 10<sup>590</sup> — that\'s a number with 590 digits.</div>';
          } else {
            fb.innerHTML = '<div class="feedback-error">\u2717 Not even close. 6 hours vs 10<sup>590</sup> years is not comparable to anything in human experience.</div>';
          }
        });
      });
    }, 3500);
  });
}

// === Puzzle 4: Passphrase Protection ===
function renderPassphrase(ws) {
  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--danger)">
        <div style="font-weight:600;color:var(--danger);margin-bottom:12px">Unprotected Private Key</div>
        <div style="font-family:var(--font-mono);font-size:11px;line-height:1.6;padding:8px;background:var(--bg-primary);border-radius:4px">
          <div>-----BEGIN RSA PRIVATE KEY-----</div>
          <div>d=${SSH_PRIV.d}, n=${SSH_PUB.n}</div>
          <div style="color:var(--text-muted)">(plaintext on disk)</div>
          <div>-----END RSA PRIVATE KEY-----</div>
        </div>
        <div style="margin-top:12px;font-size:13px;color:var(--danger)">
          If stolen: attacker can use immediately
        </div>
      </div>
      <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--success)">
        <div style="font-weight:600;color:var(--success);margin-bottom:12px">Passphrase-Protected Key</div>
        <div style="font-family:var(--font-mono);font-size:11px;line-height:1.6;padding:8px;background:var(--bg-primary);border-radius:4px">
          <div>-----BEGIN ENCRYPTED PRIVATE KEY-----</div>
          <div>Proc-Type: 4,ENCRYPTED</div>
          <div style="color:var(--warning)">a7f3b2...encrypted...9c1d4e</div>
          <div>-----END ENCRYPTED PRIVATE KEY-----</div>
        </div>
        <div style="margin-top:12px;font-size:13px;color:var(--success)">
          If stolen: useless without the passphrase
        </div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:12px">Two-Factor Security</div>
      <div style="display:flex;gap:16px;align-items:center;justify-content:center;font-size:14px">
        <div style="padding:12px;background:var(--bg-primary);border-radius:var(--radius);text-align:center">
          <div style="font-size:24px;margin-bottom:4px">\ud83d\udcbe</div>
          <div>Something you <strong>have</strong></div>
          <div style="font-size:12px;color:var(--text-muted)">The key file</div>
        </div>
        <div style="font-size:20px;color:var(--text-muted)">+</div>
        <div style="padding:12px;background:var(--bg-primary);border-radius:var(--radius);text-align:center">
          <div style="font-size:24px;margin-bottom:4px">\ud83e\udde0</div>
          <div>Something you <strong>know</strong></div>
          <div style="font-size:12px;color:var(--text-muted)">The passphrase</div>
        </div>
        <div style="font-size:20px;color:var(--text-muted)">=</div>
        <div style="padding:12px;background:var(--bg-primary);border-radius:var(--radius);text-align:center;border:1px solid var(--success)">
          <div style="font-size:24px;margin-bottom:4px">\ud83d\udd10</div>
          <div style="color:var(--success)"><strong>Strong auth</strong></div>
        </div>
      </div>
    </div>

    <div id="pp-scenarios" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
      <div style="margin-bottom:12px;font-weight:600">Scenario Check</div>
      <div style="display:flex;flex-direction:column;gap:12px" id="pp-questions">
        <div>
          <div style="margin-bottom:8px">1. Attacker steals your laptop (gets key file). Can they SSH in?</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-sm" data-q="1" data-a="yes">Yes</button>
            <button class="btn btn-sm" data-q="1" data-a="no">No, need passphrase</button>
          </div>
          <div id="pp-fb1" style="margin-top:4px"></div>
        </div>
        <div>
          <div style="margin-bottom:8px">2. Attacker knows your passphrase but doesn't have the key file. Can they SSH in?</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-sm" data-q="2" data-a="yes">Yes</button>
            <button class="btn btn-sm" data-q="2" data-a="no">No, need the file</button>
          </div>
          <div id="pp-fb2" style="margin-top:4px"></div>
        </div>
        <div>
          <div style="margin-bottom:8px">3. You have NO passphrase on your key. Attacker steals your laptop. Can they SSH in?</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-sm" data-q="3" data-a="yes">Yes, key is unprotected</button>
            <button class="btn btn-sm" data-q="3" data-a="no">No</button>
          </div>
          <div id="pp-fb3" style="margin-top:4px"></div>
        </div>
      </div>
    </div>
    <div id="pp-complete" style="display:none"></div>
  `;

  const correct = { '1': 'no', '2': 'no', '3': 'yes' };
  const explanations = {
    '1': { yes: 'Not if the key is passphrase-protected! They have the file but not the passphrase.', no: 'Correct! The passphrase encrypts the key file. File alone is useless.' },
    '2': { yes: 'They need the actual key file too. The passphrase alone does nothing.', no: 'Correct! Both factors are required. The passphrase without the file is useless.' },
    '3': { yes: 'Correct! Without a passphrase, the private key is stored in plaintext. Physical access = full access.', no: 'Without a passphrase, the key file is unencrypted. Anyone with the file can use it.' },
  };
  const answered = {};

  document.querySelectorAll('#pp-questions [data-q]').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.q;
      const a = btn.dataset.a;
      const isCorrect = a === correct[q];
      const fb = document.getElementById(`pp-fb${q}`);
      const explanation = explanations[q][a];

      fb.innerHTML = `<div class="feedback-${isCorrect ? 'success' : 'error'}">${isCorrect ? '\u2713' : '\u2717'} ${explanation}</div>`;

      if (isCorrect) {
        answered[q] = true;
        // Highlight correct button
        document.querySelectorAll(`[data-q="${q}"]`).forEach(b => b.disabled = true);
        btn.classList.add('btn-success');
      }

      if (Object.keys(answered).length === 3) {
        setTimeout(() => {
          feedback('success', 'SSH keys replace passwords with cryptographic proof. Passphrases add a second factor of security.');
          showReflection('<strong>SSH keys are public/private key authentication in practice.</strong> The same concepts from Chapters 5-7 protect every <code>git push</code>, every server login, every deployment pipeline. A passphrase-protected key gives you two-factor security: something you have (key file) + something you know (passphrase).');
          unlockTool({ id: 'ssh-keys', name: 'SSH Keys', description: 'Key-based authentication for secure remote access' });
          addKey({ id: 'ssh-keypair', name: 'SSH Keypair', description: 'Your SSH public/private key pair for server authentication' });
          showChapterComplete();
        }, 800);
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
      <h2>\u2713 Chapter 8 Complete</h2>
      <div class="lesson">
        <p>SSH keys apply public-key cryptography to authentication. No password crosses the wire, no secret is shared.</p>
        <p style="margin-top:12px">You've now seen the full arc: from Caesar ciphers to real-world authentication. Every <code>git push</code>, every HTTPS connection, every SSH login uses the concepts you've mastered.</p>
      </div>
      <button class="btn btn-primary" id="ch8-next" style="margin-top:24px">Continue to Chapter 9 \u2192</button>
    </div>
  `;
  document.getElementById('ch8-next').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('chapter-navigate', { detail: 9 }));
  });
}
