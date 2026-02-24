// Chapter registry — maps chapter numbers to their modules

const chapterModules = new Map();

export function registerChapter(num, mod) {
  chapterModules.set(num, mod);
}

export function getChapter(num) {
  return chapterModules.get(num);
}

export function getAllChapters() {
  return [...chapterModules.entries()].sort((a, b) => a[0] - b[0]);
}

// Chapter metadata (title, threat, act) — available before modules load
export const chapterMeta = [
  { num: 1, title: 'Substitution Ciphers', act: 'I', threat: 'Anyone can read your messages' },
  { num: 2, title: 'Key Exchange', act: 'I', threat: 'How do you agree on a key with someone far away?' },
  { num: 3, title: 'Encoding \u2260 Encryption', act: 'I', threat: 'You received a blob of data. What is it?' },
  { num: 4, title: 'Hashing & Integrity', act: 'I', threat: 'Someone changed the message in transit' },
  { num: 5, title: 'Public/Private Keys', act: 'II', threat: 'You need to send a secret to someone you\'ve never met' },
  { num: 6, title: 'Digital Signatures', act: 'II', threat: 'Anyone could have sent this message' },
  { num: 7, title: 'Certificates & Trust', act: 'II', threat: 'A server says it\'s your bank. How do you know?' },
  { num: 8, title: 'SSH Keys', act: 'III', threat: 'Passwords can be guessed or stolen' },
  { num: 9, title: 'JWTs', act: 'III', threat: 'How does a user carry proof of identity?' },
  { num: 10, title: 'GPG', act: 'III', threat: 'Send a message that\'s both secret AND provably from you' },
  { num: 11, title: 'Hash Chains & Blockchain', act: 'IV', threat: 'No central authority. How do you maintain a tamper-proof record?' },
];
