// Chapter 11: Hash Chains & Blockchain
// Tamper-proof records without central authority

import { sha256 } from '../engine/crypto.js';
import { updateState, getState, unlockTool, addKey } from '../engine/state.js';
import { addTerm } from '../components/glossary.js';

export const meta = {
  num: 11,
  title: 'Hash Chains & Blockchain',
  act: 'IV',
  threat: 'No central authority. How do you maintain a tamper-proof record?',
};

const PUZZLES = [
  {
    id: 'build-chain',
    title: 'Build a Chain',
    narrative: `A blockchain is a linked list secured by hashes. Each block contains: data (transactions), the hash of the previous block, and its own hash (computed from both). Changing any block would change its hash, which would break the link to the next block. The chain is only as strong as the hashes that connect it.`,
    instructions: `Build a chain of blocks. Each block's hash includes the previous block's hash, creating an unbreakable chain.`,
  },
  {
    id: 'tamper',
    title: 'Tamper Detection',
    narrative: `What happens if someone tries to change a past transaction? They can modify the data in block 3, but block 4 still contains block 3's <em>original</em> hash. The modified block 3 now has a different hash, so the link to block 4 breaks. And if they fix block 4, then block 5 breaks. The corruption <strong>cascades</strong> forward through every subsequent block.`,
    instructions: `Modify a transaction in block 3 and watch the hash cascade break the chain.`,
  },
  {
    id: 'proof-of-work',
    title: 'Proof of Work',
    narrative: `Anyone can compute a hash instantly. So what prevents someone from rewriting the entire chain? <strong>Proof of Work</strong>: to add a block, you must find a special number (nonce) that makes the block's hash start with a certain number of zeros. This takes enormous computational effort. Rewriting one block means redoing the work for it AND every block after it.`,
    instructions: `Find a nonce that produces a hash starting with the required prefix. This is simplified mining.`,
  },
  {
    id: 'consensus',
    title: 'Consensus',
    narrative: `In a decentralized network, different nodes might produce different valid blocks at the same time. Which one wins? The network needs <strong>consensus</strong>. The simplest rule: the longest valid chain wins. If an attacker wants to rewrite history, they need to outpace the entire network — this requires controlling more than 50% of computing power (a "51% attack").`,
    instructions: `Two miners propose conflicting blocks. The network votes on which chain to accept.`,
  },
];

let currentPuzzle = 0;

// Shared chain state for puzzles
let chain = [];

export function load() {
  currentPuzzle = getState().currentPuzzle || 0;
  if (currentPuzzle >= PUZZLES.length) currentPuzzle = PUZZLES.length - 1;
  chain = [];

  addTerm('Blockchain', 'A chain of blocks where each block contains data and the hash of the previous block. Changing any block invalidates all subsequent blocks, making the chain tamper-evident.', 11);
  addTerm('Block', 'A unit in a blockchain containing data (transactions), a nonce, the hash of the previous block, and its own hash.', 11);
  addTerm('Proof of Work', 'A consensus mechanism requiring miners to find a nonce that produces a hash with specific properties (e.g., leading zeros). This makes adding blocks computationally expensive, preventing easy chain rewrites.', 11);
  addTerm('Consensus', 'The process by which a decentralized network agrees on a single version of the truth. Common rule: the longest valid chain wins.', 11);
  addTerm('51% Attack', 'If one entity controls more than 50% of a network\'s computing power, they could potentially rewrite the blockchain by outpacing all other miners. This is the fundamental security assumption of proof-of-work systems.', 11);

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
  document.getElementById('chapter-title').textContent = `Chapter 11: ${meta.title}`;
  document.getElementById('threat-banner').textContent = `\u26a0 Threat: "${meta.threat}"`;
  document.getElementById('narrative-text').innerHTML = puzzle.narrative;
  document.getElementById('puzzle-instructions').innerHTML = puzzle.instructions;
  document.getElementById('feedback-area').innerHTML = '';

  const ws = document.getElementById('workspace-area');

  switch (puzzle.id) {
    case 'build-chain': renderBuildChain(ws); break;
    case 'tamper': renderTamper(ws); break;
    case 'proof-of-work': renderProofOfWork(ws); break;
    case 'consensus': renderConsensus(ws); break;
  }
  renderNav();
}

function shortHash(hash) {
  return hash.substring(0, 12) + '...';
}

// === Puzzle 1: Build a Chain ===
async function renderBuildChain(ws) {
  const transactions = [
    'Genesis Block',
    'Alice pays Bob 10',
    'Bob pays Carol 5',
    'Carol pays Dave 3',
  ];

  chain = [];

  ws.innerHTML = `
    <div id="chain-display" style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px"></div>
    <div id="chain-interact"></div>
  `;

  let blockIndex = 0;

  async function addBlock() {
    if (blockIndex >= transactions.length) {
      showBuildComplete();
      return;
    }

    const data = transactions[blockIndex];
    const prevHash = chain.length > 0 ? chain[chain.length - 1].hash : '0000000000000000';
    const blockContent = `${blockIndex}:${prevHash}:${data}`;
    const hash = await sha256(blockContent);

    chain.push({ index: blockIndex, data, prevHash, hash });

    renderChainDisplay();

    const interact = document.getElementById('chain-interact');
    if (blockIndex < transactions.length - 1) {
      interact.innerHTML = `
        <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
          <div style="margin-bottom:8px">Block ${blockIndex} added. What goes into Block ${blockIndex + 1}'s hash computation?</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button class="btn" data-includes="data-only">Just the transaction data</button>
            <button class="btn" data-includes="data-and-prev">Transaction data + previous block's hash</button>
            <button class="btn" data-includes="everything">All blocks' data combined</button>
          </div>
          <div id="chain-fb" style="margin-top:8px"></div>
        </div>
      `;

      interact.querySelectorAll('[data-includes]').forEach(btn => {
        btn.addEventListener('click', () => {
          const fb = document.getElementById('chain-fb');
          if (btn.dataset.includes === 'data-and-prev') {
            fb.innerHTML = '<div class="feedback-success">\u2713 Correct! Each block hashes its own data together with the previous block\'s hash. This is what creates the "chain" — each block is linked to the one before it.</div>';
            blockIndex++;
            setTimeout(() => addBlock(), 800);
          } else if (btn.dataset.includes === 'data-only') {
            fb.innerHTML = '<div class="feedback-error">\u2717 If we only hashed the data, blocks wouldn\'t be linked. Someone could swap blocks around.</div>';
          } else {
            fb.innerHTML = '<div class="feedback-error">\u2717 You don\'t need ALL previous data — just the previous block\'s hash (which already encodes all prior history).</div>';
          }
        });
      });
    } else {
      blockIndex++;
      addBlock();
    }
  }

  function renderChainDisplay() {
    const display = document.getElementById('chain-display');
    display.innerHTML = chain.map((block, i) => `
      <div class="chain-block fade-in" style="padding:12px;background:var(--bg-tertiary);border-radius:var(--radius);border-left:4px solid var(--success)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span style="font-weight:600;color:var(--accent)">Block ${block.index}</span>
          <span style="font-size:11px;color:var(--text-muted)">${block.data}</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:11px">
          <div><span style="color:var(--text-muted)">Prev:</span> ${shortHash(block.prevHash)}</div>
          <div><span style="color:var(--text-muted)">Hash:</span> <span class="hash-display" style="display:inline">${shortHash(block.hash)}</span></div>
        </div>
        ${i < chain.length - 1 ? '<div style="text-align:center;color:var(--text-muted);margin-top:4px">\u2193</div>' : ''}
      </div>
    `).join('');
  }

  function showBuildComplete() {
    document.getElementById('chain-interact').innerHTML = `
      <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div class="feedback-success">\u2713 Chain complete! 4 blocks, each linked to the previous by its hash. Changing any block would break every link after it.</div>
      </div>
    `;
    setTimeout(() => advancePuzzle(), 1500);
  }

  await addBlock();
}

// === Puzzle 2: Tamper Detection ===
async function renderTamper(ws) {
  // Build a fresh chain
  const data = ['Genesis Block', 'Alice pays Bob 10', 'Bob pays Carol 5', 'Carol pays Dave 3', 'Dave pays Eve 2'];
  chain = [];
  for (let i = 0; i < data.length; i++) {
    const prevHash = chain.length > 0 ? chain[chain.length - 1].hash : '0000000000000000';
    const hash = await sha256(`${i}:${prevHash}:${data[i]}`);
    chain.push({ index: i, data: data[i], prevHash, hash, valid: true });
  }

  ws.innerHTML = `
    <div id="tamper-chain" style="display:flex;flex-direction:column;gap:4px;margin-bottom:16px"></div>
    <div style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius);margin-bottom:16px">
      <div style="margin-bottom:8px">Tamper with Block 2: Change "Bob pays Carol 5" to:</div>
      <div style="display:flex;align-items:center;gap:8px">
        <input type="text" id="tamper-input" class="text-input" style="width:250px" value="Bob pays Carol 50">
        <button class="btn btn-primary" id="tamper-btn">Modify Block 2</button>
      </div>
    </div>
    <div id="tamper-result" style="display:none"></div>
  `;

  renderTamperChain();

  document.getElementById('tamper-btn').addEventListener('click', async () => {
    const newData = document.getElementById('tamper-input').value;
    if (!newData || newData === chain[2].data) return;

    document.getElementById('tamper-btn').disabled = true;

    // Modify block 2's data
    chain[2].data = newData;
    const newHash = await sha256(`2:${chain[2].prevHash}:${newData}`);

    // Block 2's hash changed
    chain[2].hash = newHash;

    // Now cascade: blocks 3+ have wrong prevHash
    for (let i = 3; i < chain.length; i++) {
      chain[i].valid = false;
      // The stored prevHash no longer matches the actual previous block's hash
    }

    // Animate the cascade
    chain[2].valid = true; // Block 2 itself is internally consistent
    renderTamperChain();

    await new Promise(r => setTimeout(r, 500));

    // Show the cascade
    for (let i = 3; i < chain.length; i++) {
      await new Promise(r => setTimeout(r, 600));
      renderTamperChain();
    }

    const result = document.getElementById('tamper-result');
    result.style.display = 'block';
    result.innerHTML = `
      <div class="fade-in" style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius)">
        <div style="margin-bottom:12px;color:var(--danger);font-weight:600">Chain Integrity Broken!</div>
        <div style="font-size:13px;line-height:1.6;margin-bottom:12px">
          Block 2's hash changed, but Block 3 still records Block 2's <em>original</em> hash.
          The mismatch cascades through every subsequent block.
        </div>
        <div style="margin-bottom:8px">How many blocks would need to be recomputed to hide this change?</div>
        <div style="display:flex;gap:8px">
          <button class="btn" data-recompute="1">Just block 2</button>
          <button class="btn" data-recompute="some">Blocks 2-4 (the rest of the chain)</button>
          <button class="btn" data-recompute="none">It's impossible to hide</button>
        </div>
        <div id="tamper-feedback" style="margin-top:8px"></div>
      </div>
    `;

    result.querySelectorAll('[data-recompute]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fb = document.getElementById('tamper-feedback');
        if (btn.dataset.recompute === 'some') {
          fb.innerHTML = '<div class="feedback-success">\u2713 Correct! You\'d need to recompute the hash for every block from the modified one to the end. In a real blockchain with millions of blocks and proof of work, this becomes computationally infeasible.</div>';
          setTimeout(() => advancePuzzle(), 1200);
        } else if (btn.dataset.recompute === '1') {
          fb.innerHTML = '<div class="feedback-error">\u2717 Block 2\'s new hash breaks Block 3\'s prevHash link. You\'d need to fix Block 3 too, which would break Block 4...</div>';
        } else {
          fb.innerHTML = '<div class="feedback-error">\u2717 It\'s theoretically possible if you recompute everything — but with proof of work, that takes enormous resources.</div>';
        }
      });
    });
  });

  function renderTamperChain() {
    const display = document.getElementById('tamper-chain');
    display.innerHTML = chain.map((block, i) => {
      const isInvalid = !block.valid;
      const borderColor = isInvalid ? 'var(--danger)' : 'var(--success)';
      const statusIcon = isInvalid ? '\u2717' : '\u2713';
      const statusColor = isInvalid ? 'var(--danger)' : 'var(--success)';
      return `
        <div class="chain-block" style="padding:10px;background:var(--bg-tertiary);border-radius:var(--radius);border-left:4px solid ${borderColor};${isInvalid ? 'opacity:0.9' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span style="font-weight:600;color:${statusColor}">${statusIcon} Block ${block.index}</span>
            <span style="font-size:11px;color:var(--text-muted)">${block.data}</span>
          </div>
          <div style="font-family:var(--font-mono);font-size:10px">
            <div><span style="color:var(--text-muted)">Prev:</span> ${shortHash(block.prevHash)} ${isInvalid ? '<span style="color:var(--danger)">(MISMATCH)</span>' : ''}</div>
            <div><span style="color:var(--text-muted)">Hash:</span> ${shortHash(block.hash)}</div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// === Puzzle 3: Proof of Work ===
async function renderProofOfWork(ws) {
  const blockData = 'Alice pays Bob 10';
  const prevHash = 'a1b2c3d4e5f60000';
  const difficulty = '000'; // Hash must start with this

  ws.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
      <div class="io-box">
        <div class="io-label">Block Data</div>
        <div class="io-content" style="font-family:var(--font-mono);font-size:12px">
          <div>Data: ${blockData}</div>
          <div>Prev: ${prevHash}</div>
        </div>
      </div>
      <div class="io-box">
        <div class="io-label">Mining Target</div>
        <div class="io-content">
          <div style="font-size:13px">Hash must start with: <code style="color:var(--accent)">${difficulty}</code></div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px">The more leading zeros required, the harder the puzzle</div>
        </div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:8px">Mining: Find a Nonce</div>
      <div style="font-size:13px;margin-bottom:12px">
        The nonce is a number you add to the block. Try different values until the hash starts with <code>${difficulty}</code>.
      </div>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <label style="font-size:13px">Nonce:</label>
        <input type="number" id="nonce-input" class="number-input" style="width:120px" value="0" min="0">
        <button class="btn btn-primary" id="nonce-try">Compute Hash</button>
        <button class="btn" id="nonce-auto">Auto-Mine</button>
      </div>
      <div id="nonce-result" style="font-family:var(--font-mono);font-size:13px;min-height:24px"></div>
      <div id="nonce-attempts" style="font-size:11px;color:var(--text-muted);margin-top:4px"></div>
    </div>
    <div id="pow-feedback" style="display:none"></div>
  `;

  let attempts = 0;
  let solved = false;

  async function tryNonce(nonce) {
    const input = `${nonce}:${prevHash}:${blockData}`;
    const hash = await sha256(input);
    attempts++;
    return hash;
  }

  document.getElementById('nonce-try').addEventListener('click', async () => {
    if (solved) return;
    const nonce = parseInt(document.getElementById('nonce-input').value);
    const hash = await tryNonce(nonce);
    const resultEl = document.getElementById('nonce-result');
    const attemptsEl = document.getElementById('nonce-attempts');

    if (hash.startsWith(difficulty)) {
      resultEl.innerHTML = `Hash: <span style="color:var(--success)">${hash}</span>`;
      attemptsEl.textContent = `Found in ${attempts} attempt(s)`;
      solved = true;
      showPowComplete(nonce, hash);
    } else {
      resultEl.innerHTML = `Hash: <span style="color:var(--danger)">${hash.substring(0, 3)}</span>${hash.substring(3)}`;
      attemptsEl.textContent = `Attempts: ${attempts} — doesn't start with "${difficulty}"`;
    }
  });

  document.getElementById('nonce-auto').addEventListener('click', async () => {
    if (solved) return;
    document.getElementById('nonce-auto').disabled = true;
    document.getElementById('nonce-auto').textContent = 'Mining...';

    let nonce = 0;
    const resultEl = document.getElementById('nonce-result');
    const attemptsEl = document.getElementById('nonce-attempts');
    const nonceInput = document.getElementById('nonce-input');

    async function mine() {
      for (let i = 0; i < 50; i++) {
        const hash = await tryNonce(nonce);
        nonceInput.value = nonce;

        if (hash.startsWith(difficulty)) {
          resultEl.innerHTML = `Hash: <span style="color:var(--success)">${hash}</span>`;
          attemptsEl.textContent = `Found in ${attempts} attempts`;
          solved = true;
          showPowComplete(nonce, hash);
          return;
        }

        if (nonce % 10 === 0) {
          resultEl.innerHTML = `Hash: <span style="color:var(--danger)">${hash.substring(0, 3)}</span>${hash.substring(3, 20)}...`;
          attemptsEl.textContent = `Attempts: ${attempts}`;
        }
        nonce++;
      }

      if (!solved) requestAnimationFrame(mine);
    }

    mine();
  });

  function showPowComplete(nonce, hash) {
    const fb = document.getElementById('pow-feedback');
    fb.style.display = 'block';
    fb.innerHTML = `
      <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
        <div class="feedback-success" style="margin-bottom:12px">\u2713 Block mined! Nonce: ${nonce}, Hash: ${shortHash(hash)}</div>
        <div style="margin-bottom:8px">If the difficulty required 6 leading zeros instead of 3, approximately how much harder would mining be?</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <button class="btn" data-harder="2x">2x harder</button>
          <button class="btn" data-harder="1000x">~1000x harder</button>
          <button class="btn" data-harder="4000x">~4000x harder</button>
        </div>
        <div id="pow-quiz-fb" style="margin-top:8px"></div>
      </div>
    `;

    fb.querySelectorAll('[data-harder]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qfb = document.getElementById('pow-quiz-fb');
        if (btn.dataset.harder === '4000x') {
          qfb.innerHTML = '<div class="feedback-success">\u2713 Correct! Each additional hex digit multiplies difficulty by ~16. Three more zeros = 16\u00b3 = 4096x harder. This exponential scaling is what makes rewriting a blockchain computationally infeasible.</div>';
          setTimeout(() => advancePuzzle(), 1200);
        } else if (btn.dataset.harder === '1000x') {
          qfb.innerHTML = '<div class="feedback-error">\u2717 Close, but each hex digit has 16 possibilities. Three more digits = 16\u00b3.</div>';
        } else {
          qfb.innerHTML = '<div class="feedback-error">\u2717 Much harder than that. Each hex character has 16 possible values.</div>';
        }
      });
    });
  }
}

// === Puzzle 4: Consensus ===
function renderConsensus(ws) {
  ws.innerHTML = `
    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:12px">The Conflict</div>
      <div style="font-size:13px;margin-bottom:12px">
        Two miners solve the proof-of-work puzzle at nearly the same time. They propose different blocks:
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div class="chain-block" style="padding:12px;border:2px solid var(--accent);border-radius:var(--radius)">
          <div style="font-weight:600;color:var(--accent);margin-bottom:8px">Miner A's Block</div>
          <div style="font-size:12px;font-family:var(--font-mono)">
            <div>Tx1: Alice \u2192 Bob: 10</div>
            <div>Tx2: Carol \u2192 Dave: 5</div>
          </div>
        </div>
        <div class="chain-block" style="padding:12px;border:2px solid var(--warning);border-radius:var(--radius)">
          <div style="font-weight:600;color:var(--warning);margin-bottom:8px">Miner B's Block</div>
          <div style="font-size:12px;font-family:var(--font-mono)">
            <div>Tx1: Alice \u2192 Eve: 10</div>
            <div>Tx2: Carol \u2192 Dave: 5</div>
          </div>
          <div style="font-size:11px;color:var(--danger);margin-top:4px">Alice pays a different person!</div>
        </div>
      </div>
    </div>

    <div style="padding:16px;background:var(--bg-tertiary);border-radius:var(--radius);margin-bottom:16px">
      <div class="io-label" style="margin-bottom:12px">Network Votes (who builds on which block?)</div>
      <div id="vote-display" style="margin-bottom:12px">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
          <span style="width:60px;font-size:12px;color:var(--accent)">Miner A:</span>
          <div id="bar-a" style="height:24px;background:var(--accent);border-radius:4px;transition:width 0.5s;width:0;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--bg-primary);font-weight:600"></div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <span style="width:60px;font-size:12px;color:var(--warning)">Miner B:</span>
          <div id="bar-b" style="height:24px;background:var(--warning);border-radius:4px;transition:width 0.5s;width:0;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--bg-primary);font-weight:600"></div>
        </div>
      </div>
      <button class="btn btn-primary" id="simulate-vote">Simulate Network Voting</button>
      <div id="vote-status" style="font-size:12px;color:var(--text-muted);margin-top:8px"></div>
    </div>

    <div id="consensus-result" style="display:none"></div>
  `;

  document.getElementById('simulate-vote').addEventListener('click', () => {
    document.getElementById('simulate-vote').disabled = true;
    const barA = document.getElementById('bar-a');
    const barB = document.getElementById('bar-b');
    const status = document.getElementById('vote-status');

    let votesA = 0;
    let votesB = 0;
    const totalNodes = 10;
    let round = 0;

    function castVote() {
      if (round >= totalNodes) {
        finishVoting();
        return;
      }

      // 60% chance for A (honest majority)
      if (Math.random() < 0.6) {
        votesA++;
      } else {
        votesB++;
      }
      round++;

      const maxWidth = 300;
      barA.style.width = `${(votesA / totalNodes) * maxWidth}px`;
      barA.textContent = votesA > 0 ? votesA : '';
      barB.style.width = `${(votesB / totalNodes) * maxWidth}px`;
      barB.textContent = votesB > 0 ? votesB : '';
      status.textContent = `Node ${round}/${totalNodes} voted...`;

      setTimeout(castVote, 400);
    }

    castVote();

    function finishVoting() {
      const winner = votesA >= votesB ? 'A' : 'B';
      const winColor = winner === 'A' ? 'var(--accent)' : 'var(--warning)';
      status.innerHTML = `<span style="color:${winColor};font-weight:600">Miner ${winner}'s chain wins with ${winner === 'A' ? votesA : votesB} votes!</span> The shorter fork is abandoned.`;

      const result = document.getElementById('consensus-result');
      result.style.display = 'block';
      result.innerHTML = `
        <div class="fade-in" style="padding:16px;background:rgba(88,166,255,0.08);border:1px solid rgba(88,166,255,0.2);border-radius:var(--radius)">
          <div style="margin-bottom:12px">To consistently win consensus and rewrite history, an attacker would need:</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn" data-attack="25">25% of network computing power</button>
            <button class="btn" data-attack="51">More than 50% of network computing power</button>
            <button class="btn" data-attack="100">100% of network computing power</button>
          </div>
          <div id="consensus-fb" style="margin-top:8px"></div>
        </div>
      `;

      result.querySelectorAll('[data-attack]').forEach(btn => {
        btn.addEventListener('click', () => {
          const fb = document.getElementById('consensus-fb');
          if (btn.dataset.attack === '51') {
            fb.innerHTML = '<div class="feedback-success">\u2713 Correct! This is the "51% attack." With majority computing power, an attacker can consistently outpace the network and build a longer chain. This is the fundamental security assumption of proof-of-work blockchains.</div>';
            setTimeout(() => {
              feedbackMsg('success', 'Hash chains create tamper-evident records. Proof of work makes tampering computationally infeasible. Consensus makes the network resilient.');
              showReflection('<strong>Blockchain combines hashing, proof of work, and consensus into a system that works without trust.</strong> No central authority decides what\'s true — the network does, through mathematics and economic incentives. Every concept from this course — hashing, public keys, signatures, verification — comes together here. Cryptography doesn\'t just protect secrets; it can replace institutions.');
              unlockTool({ id: 'hash-chain', name: 'Hash Chain', description: 'Build and verify tamper-evident chains of hashed blocks' });
              addKey({ id: 'blockchain-knowledge', name: 'Blockchain Fundamentals', description: 'Understanding of hash chains, proof of work, and decentralized consensus' });
              showChapterComplete();
            }, 800);
          } else if (btn.dataset.attack === '25') {
            fb.innerHTML = '<div class="feedback-error">\u2717 25% isn\'t enough. The honest majority would still produce the longest chain.</div>';
          } else {
            fb.innerHTML = '<div class="feedback-error">\u2717 You don\'t need 100% — just enough to consistently outpace the rest of the network.</div>';
          }
        });
      });
    }
  });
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
      <h2>\u2713 Chapter 11 Complete — Course Complete!</h2>
      <div class="lesson">
        <p>From Caesar ciphers to blockchains, you've traced the entire arc of cryptography.</p>
      </div>

      <div style="margin-top:24px;padding:20px;background:var(--bg-tertiary);border-radius:var(--radius);text-align:left">
        <h3 style="margin-bottom:16px;color:var(--accent)">Your Journey Through Cleartext</h3>
        <div style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13px;line-height:1.8">
          <span style="color:var(--text-muted)">Act I</span>
          <span>Classical Ciphers — Caesar, substitution, frequency analysis</span>
          <span style="color:var(--text-muted)">Act II</span>
          <span>Modern Foundations — Hashing, symmetric encryption, key exchange</span>
          <span style="color:var(--text-muted)">Act III</span>
          <span>Public-Key Cryptography — RSA, signatures, certificates, SSH, JWTs, GPG</span>
          <span style="color:var(--text-muted)">Act IV</span>
          <span>Decentralized Trust — Hash chains, proof of work, consensus</span>
        </div>
      </div>

      <div class="reflection-box" style="margin-top:20px">
        <strong>The big idea:</strong> Cryptography is not just about hiding secrets. It's about building trust in systems where no single party can be trusted. Every HTTPS connection, every git commit signature, every cryptocurrency transaction relies on the same principles you've mastered — math that's easy to verify but impossibly hard to fake.
      </div>

      <div style="margin-top:20px;font-size:14px;color:var(--text-muted);text-align:center">
        You've unlocked all tools and completed all chapters.<br>
        Explore the glossary and tools panel to review what you've learned.
      </div>
    </div>
  `;
}
