import { browser } from '$app/env';
import { AuthClient, defaultStorage } from '@convex-dev/auth/browser';
import type { ConvexClient } from 'convex/browser';
import { api } from '../../convex/_generated/api';

const SECRET_KEY = '__convexAuthEmailMagicLinkSecret';
export const AFTER_LOGIN_KEY = 'gift-exchange-after-login';

type SendResult =
	| { success: true }
	| {
			success: false;
			userError:
				| { error: 'INVALID_EMAIL' }
				| { error: 'RATE_LIMITED'; retryAfterMs: number }
				| { error: 'OTHER_ERROR'; cause: unknown };
	  };

type SignInResult =
	| { status: 'complete' }
	| {
			status: 'error';
			userError:
				| { error: 'MISSING_SECRET' }
				| { error: 'INVALID_CHALLENGE' }
				| { error: 'INCORRECT_CODE' }
				| { error: 'OTHER_ERROR'; cause: unknown };
	  };

export type AuthHandle = {
	readonly isLoading: boolean;
	readonly isAuthenticated: boolean;
	fetchAccessToken: (args: { forceRefreshToken: boolean }) => Promise<string | null>;
	signOut: () => Promise<void>;
	sendMagicLink: (email: string) => Promise<SendResult>;
	signInWithCode: (emailCode: string) => Promise<SignInResult>;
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
};

export function setupAppAuth(convex: ConvexClient, deploymentUrl: string): AuthHandle {
	if (handle) return handle;
	if (!browser) {
		handle = signedOut;
		return handle;
	}

	const storage = defaultStorage();
	const secretKey = `${SECRET_KEY}:${deploymentUrl}`;
	const authClient = new AuthClient({
		mode: 'spa',
		storage,
		storageNamespace: deploymentUrl,
		authApi: {
			refreshSession: (refreshToken) =>
				convex.mutation(api.auth.refreshSession, { refreshToken }),
			signOut: async (refreshToken) => {
				await convex.mutation(api.auth.signOut, { refreshToken });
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
		signOut: () => authClient.signOut(),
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
	};
	return handle;
}

export function getAuth(): AuthHandle {
	if (handle === null) {
		throw new Error('Auth has not been set up.');
	}
	return handle;
}
