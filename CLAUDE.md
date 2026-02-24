# Cleartext — A Cryptography Puzzle Game

Browser-based puzzle game that teaches cryptography from first principles. Players build a secure communication network, learning each cryptographic tool by facing the real-world threat it was invented to solve.

## Quick Start

```bash
# No build step. Just serve the static files:
python3 -m http.server 8080
# Open http://localhost:8080
```

## Architecture

Vanilla JS with ES modules. No framework, no build tool, no backend.

```
index.html              # Single page shell
css/main.css            # All styles
js/
  main.js               # Controller: navigation, pane resizing, chapter registration
  engine/
    state.js            # Game state (localStorage persistence)
    chapters.js         # Chapter registry + metadata
    crypto.js           # Educational crypto primitives (Caesar, Vigenere, SHA-256, modPow, DH, Base64, Hex)
  components/
    glossary.js         # Sidebar glossary that accumulates terms
    toolkit.js          # Bottom bar showing unlocked tools + keys
    alpha-tool.js       # Interactive alphabet ruler + subtraction tool
  chapters/
    chapter1.js - chapter11.js  # Each chapter is a self-contained module
```

**Key patterns:**
- Each chapter exports `meta` (num, title, act, threat) and `load()`.
- Chapters communicate with main via `CustomEvent('chapter-navigate', { detail: nextChapterNum })`.
- State flows through `js/engine/state.js` — tools, keys, glossary terms, progress.
- All crypto is simplified/simulated for learning. Small numbers, visual metaphors. NOT real security implementations.

## Development Workflow

- Simple changes: just implement directly.
- Larger changes: think through the approach before coding.
- Always create a feature branch, commit with descriptive messages, and create a PR.

## Code Quality

- No build step means no linter — be disciplined about consistency.
- Test in browser after changes. Open console, check for import errors.
- Keep chapters self-contained. A chapter should work even if others are broken.
- CSS uses custom properties throughout — change the theme in `:root`, not scattered through the file.

## Content Guidelines

- **No lectures.** Every concept is introduced through a scenario, not an explanation.
- Explanations come AFTER the player has done the thing, as reflection boxes.
- Wrong choices should play out consequences, not just say "wrong."
- The tone is quiet and smart, not campy. "Intelligence briefing," not "spy cartoon."

## After Completing Work

Before wrapping up a non-trivial PR, self-assess:
- What was the hardest decision or trickiest problem?
- Did anything surprise you or require a workaround?
- Would a future session benefit from knowing this?
If yes, update this file with the pattern or gotcha.

## Gotchas

- Vigenere crib cracking: when extracting cipher letters for subtraction, strip spaces first (`replace(/[^A-Z]/g, '')`), then index. The crib "ATTACK" against key "SPY" yields "SPYSPY" — accept both the repeated and base keyword.
- `modPow` in crypto.js uses BigInt internally but returns Number. Keep educational RSA parameters small (n < 100) to avoid overflow in player-facing math.
- Chapter 11 uses `crypto.subtle.digest` (SHA-256) which is async — all hash operations need `await`.

## Roadmap

### Next: Visual Polish & Gamification (all-ages friendly)
- Add personality and delight: animations, transitions, maybe subtle sound effects
- Consider a mascot or character guide for younger audiences
- Add progress visualization (progress bar, chapter map, or journey view)
- Achievement/badge system for completing chapters, finding easter eggs
- Make the espionage narrative more accessible — "helping friends send secret messages" framing
- Color themes or lighter mode option for younger players
- Mobile responsiveness improvements (currently desktop-first)
- Micro-interactions: celebrate puzzle completion, animate tool unlocks
- Consider difficulty modes (guided vs freeform)
- Add hints system for when players get stuck

### Future
- Act I-III capstone scenarios (multi-step, no instructions, combine all tools)
- Final capstone: full journey summary connecting Caesar to blockchain
- Accessibility audit (screen reader support, keyboard navigation)
- Shareable completion certificates ("I completed Cleartext!")
- Teacher/parent mode with progress tracking for multiple players
