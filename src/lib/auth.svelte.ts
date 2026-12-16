import { browser } from '$app/env';
import { AuthClient, defaultStorage } from '@convex-dev/auth/browser';
import { ConvexHttpClient, type ConvexClient } from 'convex/browser';
import { api } from '../../convex/_generated/api';

const SECRET_KEY = '__convexAuthEmailMagicLinkSecret';
const RESET_SECRET_KEY = '__convexAuthPasswordResetSecret';
export const AFTER_LOGIN_KEY = 'gift-exchange-after-login';

export function consumeAfterLogin(): { kind: 'join'; token: string } | { kind: 'events' } {
	const next = sessionStorage.getItem(AFTER_LOGIN_KEY);
	sessionStorage.removeItem(AFTER_LOGIN_KEY);
	if (next?.startsWith('/join/')) {
		return { kind: 'join', token: decodeURIComponent(next.slice('/join/'.length)) };
	}
	return { kind: 'events' };
}

type AuthUserError = {
	error: string;
	retryAfterMs?: number;
	minimumLength?: number;
	maximumLength?: number;
	cause?: unknown;
};

type SendResult = { success: true } | { success: false; userError: AuthUserError };

type SignInResult = { status: 'complete' } | { status: 'error'; userError: AuthUserError };

export type AuthHandle = {
	readonly isLoading: boolean;
	readonly isAuthenticated: boolean;
	fetchAccessToken: (args: { forceRefreshToken: boolean }) => Promise<string | null>;
	signOut: () => Promise<void>;
	sendMagicLink: (email: string) => Promise<SendResult>;
	signInWithCode: (emailCode: string) => Promise<SignInResult>;
	signInWithPassword: (email: string, password: string) => Promise<SignInResult>;
	sendPasswordReset: (email: string) => Promise<SendResult>;
	checkPasswordReset: (emailCode: string) => Promise<SignInResult>;
	completePasswordReset: (emailCode: string, newPassword: string) => Promise<SignInResult>;
};

let handle: AuthHandle | null = null;

const signedOut: AuthHandle = {
	get isLoading() {
		return true;
	},
	get isAuthenticated() {
		return false;
	},
	fetchAccessToken: () => Promise.resolve(null),
	signOut: () => Promise.resolve(),
	sendMagicLink: () =>
		Promise.resolve({
			success: false as const,
			userError: { error: 'OTHER_ERROR' as const, cause: 'Sign-in runs in the browser.' },
		}),
	signInWithCode: () =>
		Promise.resolve({
			status: 'error' as const,
			userError: { error: 'OTHER_ERROR' as const, cause: 'Sign-in runs in the browser.' },
		}),
	signInWithPassword: () =>
		Promise.resolve({
			status: 'error' as const,
			userError: { error: 'OTHER_ERROR' as const, cause: 'Sign-in runs in the browser.' },
		}),
	sendPasswordReset: () =>
		Promise.resolve({
			success: false as const,
			userError: { error: 'OTHER_ERROR' as const, cause: 'Sign-in runs in the browser.' },
		}),
	checkPasswordReset: () =>
		Promise.resolve({
			status: 'error' as const,
			userError: { error: 'OTHER_ERROR' as const, cause: 'Sign-in runs in the browser.' },
		}),
	completePasswordReset: () =>
		Promise.resolve({
			status: 'error' as const,
			userError: { error: 'OTHER_ERROR' as const, cause: 'Sign-in runs in the browser.' },
		}),
};

export function setupAppAuth(convex: ConvexClient, deploymentUrl: string): AuthHandle {
	if (handle) return handle;
	if (!browser) {
		handle = signedOut;
		return handle;
	}

	const storage = defaultStorage();
	const secretKey = `${SECRET_KEY}:${deploymentUrl}`;
	const resetKey = `${RESET_SECRET_KEY}:${deploymentUrl}`;
	// Refresh and sign-out go over HTTP. The websocket client pauses that
	// socket while it waits for a new token, so sending those mutations on
	// the socket can leave sign-in and sign-out waiting forever.
	const http = new ConvexHttpClient(deploymentUrl);
	const authClient = new AuthClient({
		mode: 'spa',
		storage,
		storageNamespace: deploymentUrl,
		authApi: {
			refreshSession: (refreshToken) => http.mutation(api.auth.refreshSession, { refreshToken }),
			signOut: async (refreshToken) => {
				await http.mutation(api.auth.signOut, { refreshToken });
			},
		},
	});

	let isLoading = $state(true);
	let isAuthenticated = $state(false);
	authClient.subscribe(() => {
		const next = authClient.getSnapshot();
		if (next.isLoading !== isLoading) isLoading = next.isLoading;
		if (next.isAuthenticated !== isAuthenticated) isAuthenticated = next.isAuthenticated;
	});
	void authClient.init();

	handle = {
		get isLoading() {
			return isLoading;
		},
		get isAuthenticated() {
			return isAuthenticated;
		},
		fetchAccessToken: (args) => authClient.fetchAccessToken(args),
		signOut: async () => {
			try {
				const suffix = deploymentUrl.replace(/[^a-zA-Z0-9]/g, '');
				const refreshToken = localStorage.getItem(`__convexAuthRefreshToken_${suffix}`);
				localStorage.removeItem(`__convexAuthJWT_${suffix}`);
				localStorage.removeItem(`__convexAuthRefreshToken_${suffix}`);
				if (refreshToken) {
					void http.mutation(api.auth.signOut, { refreshToken }).catch(() => undefined);
				}
			} catch {
				// Private-mode storage can throw. Still leave the page.
			}
			window.location.assign('/');
		},
		async sendMagicLink(email) {
			try {
				const result = await convex.mutation(api.auth.sendEmailMagicLink, { email });
				if (result.success) {
					await storage.setItem(secretKey, result.browserSecret);
					return { success: true };
				}
				return result;
			} catch (cause) {
				return { success: false, userError: { error: 'OTHER_ERROR', cause } };
			}
		},
		async signInWithCode(emailCode) {
			const browserSecret = await storage.getItem(secretKey);
			if (browserSecret === null || browserSecret === undefined || browserSecret === '') {
				return { status: 'error', userError: { error: 'MISSING_SECRET' } };
			}
			try {
				const result = await authClient.withSignInPending(async () => {
					const signedIn = await convex.mutation(api.auth.signInWithEmailMagicLink, {
						emailCode,
						browserSecret,
					});
					if (signedIn.status === 'complete') {
						await authClient.setSession(signedIn.tokens);
					}
					return signedIn;
				});
				if (result.status === 'complete') {
					await storage.removeItem(secretKey);
					return { status: 'complete' };
				}
				return { status: 'error', userError: result.userError };
			} catch (cause) {
				return { status: 'error', userError: { error: 'OTHER_ERROR', cause } };
			}
		},
		async signInWithPassword(email, password) {
			try {
				const result = await authClient.withSignInPending(async () => {
					const signedIn = await convex.mutation(api.auth.signInWithEmailPassword, {
						email,
						password,
					});
					if (signedIn.status === 'complete') {
						await authClient.setSession(signedIn.tokens);
					}
					return signedIn;
				});
				if (result.status === 'complete') return { status: 'complete' };
				return { status: 'error', userError: result.userError };
			} catch (cause) {
				return { status: 'error', userError: { error: 'OTHER_ERROR', cause } };
			}
		},
		async sendPasswordReset(email) {
			try {
				const result = await convex.mutation(api.auth.startPasswordRecovery, { email });
				if (result.success) {
					await storage.setItem(resetKey, result.browserSecret);
					return { success: true };
				}
				return result;
			} catch (cause) {
				return { success: false, userError: { error: 'OTHER_ERROR', cause } };
			}
		},
		async checkPasswordReset(emailCode) {
			const browserSecret = await storage.getItem(resetKey);
			if (browserSecret === null || browserSecret === undefined || browserSecret === '') {
				return { status: 'error', userError: { error: 'MISSING_SECRET' } };
			}
			try {
				const result = await convex.query(api.auth.checkPasswordRecovery, {
					emailCode,
					browserSecret,
				});
				if (result.success) return { status: 'complete' };
				return { status: 'error', userError: result.userError };
			} catch (cause) {
				return { status: 'error', userError: { error: 'OTHER_ERROR', cause } };
			}
		},
		async completePasswordReset(emailCode, newPassword) {
			const browserSecret = await storage.getItem(resetKey);
			if (browserSecret === null || browserSecret === undefined || browserSecret === '') {
				return { status: 'error', userError: { error: 'MISSING_SECRET' } };
			}
			try {
				const result = await authClient.withSignInPending(async () => {
					const signedIn = await convex.mutation(api.auth.completePasswordRecovery, {
						emailCode,
						browserSecret,
						newPassword,
					});
					if (signedIn.status === 'complete') {
						await authClient.setSession(signedIn.tokens);
					}
					return signedIn;
				});
				if (result.status === 'complete') {
					await storage.removeItem(resetKey);
					return { status: 'complete' };
				}
				return { status: 'error', userError: result.userError };
			} catch (cause) {
				return { status: 'error', userError: { error: 'OTHER_ERROR', cause } };
			}
		},
	};
	return handle;
}

export function getAuth(): AuthHandle {
	if (handle === null) {
		throw new Error('Auth has not been set up.');
	}
	return handle;
}
