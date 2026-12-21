import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** A new random secret for a cookie: 256 bits, URL-safe. */
export function generateToken(): string {
	return randomBytes(32).toString('base64url');
}

/**
 * What is stored for a session token. The token is long and random, so a plain
 * SHA-256 is enough: there is nothing to guess, and a leaked table cannot be
 * turned back into working cookies.
 */
export function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

/** Compares two secrets without leaking, through timing, where they first differ. */
export function sameSecret(a: string, b: string): boolean {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	return left.length === right.length && timingSafeEqual(left, right);
}
