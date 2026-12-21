import { PBKDF2_ITERATIONS_NEW } from './config.js';

export const cryptoLib = {
    generateSalt: () => window.crypto.getRandomValues(new Uint8Array(16)),

    generateIV: () => window.crypto.getRandomValues(new Uint8Array(12)),

    deriveKey: async (password, salt, iterations = PBKDF2_ITERATIONS_NEW) => {
        const enc = new TextEncoder();
        const keyMaterial = await window.crypto.subtle.importKey(
            'raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']
        );
        return window.crypto.subtle.deriveKey({
            name: 'PBKDF2',
            salt: salt,
            iterations: iterations,
            hash: 'SHA-256'
        }, keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },

    encrypt: async (data, key) => {
        const iv = cryptoLib.generateIV();
        const enc = new TextEncoder();
        const ciphertext = await window.crypto.subtle.encrypt({
            name: 'AES-GCM',
            iv: iv
        }, key, enc.encode(JSON.stringify(data)));
        return { iv, data: new Uint8Array(ciphertext) };
    },

    decrypt: async (encrypted, key) => {
        const decrypted = await window.crypto.subtle.decrypt({
            name: 'AES-GCM',
            iv: encrypted.iv
        }, key, encrypted.data);
        return JSON.parse(new TextDecoder().decode(decrypted));
    }
};