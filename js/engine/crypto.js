// Simplified crypto primitives for the game
// These are educational — NOT for real security

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// === Caesar Cipher ===
export function caesarEncrypt(text, shift) {
  shift = ((shift % 26) + 26) % 26;
  return text.split('').map(ch => {
    const upper = ch.toUpperCase();
    const idx = ALPHA.indexOf(upper);
    if (idx === -1) return ch;
    const shifted = ALPHA[(idx + shift) % 26];
    return ch === upper ? shifted : shifted.toLowerCase();
  }).join('');
}

export function caesarDecrypt(text, shift) {
  return caesarEncrypt(text, 26 - shift);
}

// === Frequency Analysis ===
export function letterFrequency(text) {
  const counts = {};
  for (const ch of ALPHA) counts[ch] = 0;
  let total = 0;
  for (const ch of text.toUpperCase()) {
    if (ALPHA.includes(ch)) {
      counts[ch]++;
      total++;
    }
  }
  const freq = {};
  for (const ch of ALPHA) {
    freq[ch] = total > 0 ? counts[ch] / total : 0;
  }
  return freq;
}

// English letter frequencies (approximate)
export const ENGLISH_FREQ = {
  E: 0.127, T: 0.091, A: 0.082, O: 0.075, I: 0.070,
  N: 0.067, S: 0.063, H: 0.061, R: 0.060, D: 0.043,
  L: 0.040, C: 0.028, U: 0.028, M: 0.024, W: 0.024,
  F: 0.022, G: 0.020, Y: 0.020, P: 0.019, B: 0.015,
  V: 0.010, K: 0.008, J: 0.002, X: 0.002, Q: 0.001, Z: 0.001,
};

// === Vigenere Cipher ===
export function vigenereEncrypt(text, key) {
  key = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!key) return text;
  let ki = 0;
  return text.split('').map(ch => {
    const upper = ch.toUpperCase();
    const idx = ALPHA.indexOf(upper);
    if (idx === -1) return ch;
    const shift = ALPHA.indexOf(key[ki % key.length]);
    ki++;
    const enc = ALPHA[(idx + shift) % 26];
    return ch === upper ? enc : enc.toLowerCase();
  }).join('');
}

export function vigenereDecrypt(text, key) {
  key = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!key) return text;
  let ki = 0;
  return text.split('').map(ch => {
    const upper = ch.toUpperCase();
    const idx = ALPHA.indexOf(upper);
    if (idx === -1) return ch;
    const shift = ALPHA.indexOf(key[ki % key.length]);
    ki++;
    const dec = ALPHA[(idx - shift + 26) % 26];
    return ch === upper ? dec : dec.toLowerCase();
  }).join('');
}

// === Monoalphabetic Substitution ===
export function monoSubEncrypt(text, mapping) {
  return text.split('').map(ch => {
    const upper = ch.toUpperCase();
    if (!ALPHA.includes(upper)) return ch;
    const mapped = mapping[upper] || upper;
    return ch === upper ? mapped : mapped.toLowerCase();
  }).join('');
}

// === Encoding (Base64, Hex) ===
export function toBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

export function fromBase64(b64) {
  try {
    return decodeURIComponent(escape(atob(b64)));
  } catch {
    return null;
  }
}

export function toHex(str) {
  return Array.from(new TextEncoder().encode(str))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export function fromHex(hex) {
  try {
    const bytes = hex.match(/.{1,2}/g).map(b => parseInt(b, 16));
    return new TextDecoder().decode(new Uint8Array(bytes));
  } catch {
    return null;
  }
}

// === Hashing (simplified SHA-256 using Web Crypto) ===
export async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Simple/fast hash for visual demos (NOT cryptographic)
export function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + ch;
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

// === Simplified RSA-like operations (small numbers for education) ===
export function modPow(base, exp, mod) {
  let result = 1n;
  base = BigInt(base) % BigInt(mod);
  exp = BigInt(exp);
  mod = BigInt(mod);
  while (exp > 0n) {
    if (exp % 2n === 1n) result = (result * base) % mod;
    exp = exp / 2n;
    base = (base * base) % mod;
  }
  return Number(result);
}

// Simple Diffie-Hellman with small numbers
export function dhDemo(p, g, privateA, privateB) {
  const publicA = modPow(g, privateA, p);
  const publicB = modPow(g, privateB, p);
  const sharedA = modPow(publicB, privateA, p);
  const sharedB = modPow(publicA, privateB, p);
  return { publicA, publicB, sharedA, sharedB };
}
