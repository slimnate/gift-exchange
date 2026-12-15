import { components, internal } from './_generated/api';
import { env } from './_generated/server';
import { setupConvexAuth } from '@convex-dev/auth/server';
import { setupEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/server';

const SITE_URL = env.SITE_URL ?? 'http://localhost:5173';

const auth = setupConvexAuth({ component: components.auth });

export const { signOut, refreshSession, isAuthenticated } = auth;

export const { sendEmailMagicLink, signInWithEmailMagicLink } = setupEmailMagicLink(auth, {
	component: components.authEmail,
	emailSender: {
		kind: 'resend',
		sendEmail: components.resend.lib.sendEmail,
		apiKey: env.RESEND_API_KEY ?? '',
		from: `${env.SENDER_NAME ?? 'Gift Exchange'} <${env.SENDER_EMAIL ?? 'noreply@localhost'}>`,
	},
	url: `${SITE_URL}/sign-in-with-link`,
}).attachUserCallbacks({
	createUser: internal.users.createUser,
});
