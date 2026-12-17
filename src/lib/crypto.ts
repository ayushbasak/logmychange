const PBKDF2_ITERATIONS = 310_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.byteLength; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
	const binary = atob(b64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}

export function generateSalt(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return toBase64(bytes);
}

export function generateRecoveryKey(): string {
	const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const bytes = crypto.getRandomValues(new Uint8Array(24));
	let raw = '';
	for (let i = 0; i < 24; i++) {
		raw += alphabet[bytes[i] % alphabet.length];
	}
	return raw.match(/.{1,4}/g)?.join('-') ?? raw;
}

export async function generateMasterKey(): Promise<CryptoKey> {
	return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

export async function deriveWrappingKey(secret: string, saltB64: string): Promise<CryptoKey> {
	const keyMaterial = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret.trim()),
		'PBKDF2',
		false,
		['deriveKey']
	);
	return crypto.subtle.deriveKey(
		{
			name: 'PBKDF2',
			salt: fromBase64(saltB64) as BufferSource,
			iterations: PBKDF2_ITERATIONS,
			hash: 'SHA-256'
		},
		keyMaterial,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
}

export async function wrapMasterKey(masterKey: CryptoKey, wrappingKey: CryptoKey): Promise<string> {
	const rawMaster = await crypto.subtle.exportKey('raw', masterKey);
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const encrypted = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv },
		wrappingKey,
		rawMaster
	);
	return `${toBase64(iv)}:${toBase64(new Uint8Array(encrypted))}`;
}

export async function unwrapMasterKey(wrappedStr: string, wrappingKey: CryptoKey): Promise<CryptoKey> {
	const [ivB64, ctB64] = wrappedStr.split(':');
	if (!ivB64 || !ctB64) throw new Error('Invalid wrapped key format');
	const rawMaster = await crypto.subtle.decrypt(
		{ name: 'AES-GCM', iv: fromBase64(ivB64) as BufferSource },
		wrappingKey,
		fromBase64(ctB64) as BufferSource
	);
	return crypto.subtle.importKey('raw', rawMaster, { name: 'AES-GCM', length: 256 }, true, [
		'encrypt',
		'decrypt'
	]);
}

export async function encryptPayload<T>(payload: T, masterKey: CryptoKey): Promise<string> {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const encoded = encoder.encode(JSON.stringify(payload));
	const encrypted = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv },
		masterKey,
		encoded
	);
	return `${toBase64(iv)}:${toBase64(new Uint8Array(encrypted))}`;
}

export async function decryptPayload<T>(encryptedStr: string, masterKey: CryptoKey): Promise<T> {
	const [ivB64, ctB64] = encryptedStr.split(':');
	if (!ivB64 || !ctB64) throw new Error('Invalid encrypted payload');
	const decrypted = await crypto.subtle.decrypt(
		{ name: 'AES-GCM', iv: fromBase64(ivB64) as BufferSource },
		masterKey,
		fromBase64(ctB64) as BufferSource
	);
	return JSON.parse(decoder.decode(decrypted)) as T;
}
