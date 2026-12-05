import CryptoJS from 'crypto-js';

// Derive a key from the master password using PBKDF2 for stronger protection
function deriveKey(masterPassword: string, salt: string): string {
  return CryptoJS.PBKDF2(masterPassword, salt, {
    keySize: 256 / 32,
    iterations: 10000,
  }).toString();
}

const SALT = 'phub-vault-static-salt-v1';

export function encrypt(plaintext: string, masterPassword: string): string {
  const key = deriveKey(masterPassword, SALT);
  return CryptoJS.AES.encrypt(plaintext, key).toString();
}

export function decrypt(ciphertext: string, masterPassword: string): string {
  const key = deriveKey(masterPassword, SALT);
  const bytes = CryptoJS.AES.decrypt(ciphertext, key);
  const text = bytes.toString(CryptoJS.enc.Utf8);
  if (!text) throw new Error('failed');
  return text;
}

// Verifier: store an encrypted known token to validate the master password
const VERIFIER_KEY = 'vault_verifier';
const VERIFIER_PLAINTEXT = 'PHUB_VAULT_OK';

export function setMasterPassword(masterPassword: string): void {
  const verifier = encrypt(VERIFIER_PLAINTEXT, masterPassword);
  localStorage.setItem('phub_' + VERIFIER_KEY, verifier);
}

export function verifyMasterPassword(masterPassword: string): boolean {
  const stored = localStorage.getItem('phub_' + VERIFIER_KEY);
  if (!stored) return false;
  try {
    return decrypt(stored, masterPassword) === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export function hasMasterPassword(): boolean {
  return localStorage.getItem('phub_' + VERIFIER_KEY) !== null;
}
