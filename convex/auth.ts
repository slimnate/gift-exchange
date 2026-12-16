import { components, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { env, mutation } from './_generated/server';
import { getAuthUserId, setupConvexAuth } from '@convex-dev/auth/server';
import { setupEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/server';
import { setupEmailPassword } from '@convex-dev/auth/methods/email-password/server';
import { v } from 'convex/values';

const SITE_URL = env.SITE_URL ?? 'http://localhost:5173';
const MIN_PASSWORD_LENGTH = 8;

const auth = setupConvexAuth({ component: components.auth });

export const { signOut, refreshSession, isAuthenticated } = auth;

const emailSender = {
	kind: 'resend' as const,
	sendEmail: components.resend.lib.sendEmail,
	apiKey: env.RESEND_API_KEY ?? '',
	from: `${env.SENDER_NAME ?? 'Gift Exchange'} <${env.SENDER_EMAIL ?? 'noreply@localhost'}>`,
};

export const { sendEmailMagicLink, signInWithEmailMagicLink } = setupEmailMagicLink(auth, {
	component: components.authEmail,
	emailSender,
	url: `${SITE_URL}/sign-in-with-link`,
}).attachUserCallbacks({
	createUser: internal.users.createUser,
});

export const {
	signInWithEmailPassword,
	startPasswordRecovery,
	checkPasswordRecovery,
	completePasswordRecovery,
} = setupEmailPassword(auth, {
	component: components.authEmail,
	passwordComponent: components.authPassword,
	emailSender,
	urls: {
		signUp: `${SITE_URL}/sign-in-with-link`,
		changeEmail: `${SITE_URL}/create-password`,
		recovery: `${SITE_URL}/reset-password`,
	},
}).attachUserCallbacks({
	createUser: internal.users.createPasswordUser,
});

const beginError = v.union(
	v.object({ error: v.literal('RATE_LIMITED'), retryAfterMs: v.number() }),
	v.object({ error: v.literal('USER_NOT_FOUND') }),
);

export const beginSignIn = mutation({
	args: { email: v.string() },
	returns: v.union(
		v.object({ next: v.literal('password') }),
		v.object({ next: v.literal('magicLink') }),
		v.object({ next: v.literal('error'), userError: beginError }),
	),
	handler: async (ctx, { email }) => {
		const lookup = await ctx.runMutation(components.authEmail.verifiedEmails.lookupEmail, {
			email,
		});
		if (!lookup.success) {
			if (lookup.userError.error === 'RATE_LIMITED') {
				return { next: 'error' as const, userError: lookup.userError };
			}
			return { next: 'magicLink' as const };
		}
		const user = await ctx.db.get('users', lookup.userId as Id<'users'>);
		if (user === null) {
			return { next: 'error' as const, userError: { error: 'USER_NOT_FOUND' as const } };
		}
		if (user.passwordSetAt === undefined) {
			return { next: 'magicLink' as const };
		}
		return { next: 'password' as const };
	},
});

const passwordChoiceError = v.union(
	v.object({ error: v.literal('NOT_LOGGED_IN') }),
	v.object({ error: v.literal('PASSWORD_ALREADY_SET') }),
	v.object({ error: v.literal('PASSWORD_TOO_SHORT'), minimumLength: v.number() }),
	v.object({ error: v.literal('PASSWORD_TOO_LONG'), maximumLength: v.number() }),
	v.object({ error: v.literal('PASSWORD_HAS_SURROUNDING_WHITESPACE') }),
	v.object({ error: v.literal('PASSWORD_TOO_COMMON') }),
);

export const setInitialPassword = mutation({
	args: { password: v.string() },
	returns: v.union(
		v.object({ success: v.literal(true) }),
		v.object({ success: v.literal(false), userError: passwordChoiceError }),
	),
	handler: async (ctx, { password }) => {
		const userId = await getAuthUserId(ctx);
		if (userId === null) {
			return { success: false as const, userError: { error: 'NOT_LOGGED_IN' as const } };
		}
		const user = await ctx.db.get('users', userId);
		if (user === null) {
			throw new Error('Your account is missing.');
		}
		if (user.passwordSetAt !== undefined) {
			return {
				success: false as const,
				userError: { error: 'PASSWORD_ALREADY_SET' as const },
			};
		}
		// The password method's changePassword requires the current password.
		// A magic-link account has none yet, so set the first password only for
		// the signed-in user, and only while passwordSetAt is still empty.
		const setResult = await ctx.runMutation(
			components.authPassword.public._internal_dangerous_setPassword,
			{
				userId,
				password,
				minimumLength: MIN_PASSWORD_LENGTH,
			},
		);
		if (!setResult.success) {
			return setResult;
		}
		await ctx.db.patch('users', userId, { passwordSetAt: Date.now() });
		return { success: true as const };
	},
});
