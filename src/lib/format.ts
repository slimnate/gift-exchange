export function displayName(name: string | null | undefined): string {
	const trimmed = name?.trim();
	if (trimmed) return trimmed;
	return 'Unnamed guest';
}

export function formatBudget(budget: number | null | undefined): string | null {
	if (budget === null || budget === undefined) return null;
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: 'USD',
		maximumFractionDigits: 0,
	}).format(budget);
}

export function eventTypeLabel(type: 'secret_santa' | 'white_elephant'): string {
	return type === 'secret_santa' ? 'Secret Santa' : 'White Elephant';
}

export type EventStatus = 'setup' | 'drawn' | 'active' | 'complete';

export function statusChipClass(status: EventStatus): string {
	if (status === 'setup') return 'chip chip-setup';
	if (status === 'active') return 'chip chip-progress';
	return 'chip';
}

export function statusTextClass(status: EventStatus): string {
	if (status === 'setup') return 'text-cranberry';
	if (status === 'active') return 'text-yellow-deep';
	return '';
}

export function statusLabel(status: EventStatus): string {
	switch (status) {
		case 'setup':
			return 'Setting up';
		case 'drawn':
			return 'Names drawn';
		case 'active':
			return 'In progress';
		case 'complete':
			return 'Complete';
	}
}

export function actionError(error: unknown): string {
	if (error instanceof Error && error.message.trim().length > 0) {
		return error.message.replace(/^Uncaught Error:\s*/, '');
	}
	return 'Something went wrong. Please try again.';
}

export function describeAuthError(
	error: string,
	details?: { retryAfterMs?: number; minimumLength?: number; maximumLength?: number },
): string {
	switch (error) {
		case 'INVALID_EMAIL':
			return 'That email address does not look valid.';
		case 'RATE_LIMITED':
			return `Too many attempts. Try again in ${Math.max(1, Math.ceil((details?.retryAfterMs ?? 0) / 60_000))} minutes.`;
		case 'MISSING_SECRET':
			return 'Open the link in the same browser where you asked for it, or request a new one here.';
		case 'INVALID_CHALLENGE':
			return 'This link has expired or already been used. Request a new one.';
		case 'INCORRECT_CODE':
			return 'Open the newest email we sent you.';
		case 'INVALID_CREDENTIALS':
			return 'That password is incorrect.';
		case 'USER_NOT_FOUND':
		case 'EMAIL_NOT_FOUND':
			return 'No account uses that email.';
		case 'PASSWORD_TOO_SHORT':
			return `Use at least ${details?.minimumLength ?? 8} characters.`;
		case 'PASSWORD_TOO_LONG':
			return `Use at most ${details?.maximumLength ?? 100} characters.`;
		case 'PASSWORD_HAS_SURROUNDING_WHITESPACE':
			return 'The password cannot start or end with a space.';
		case 'PASSWORD_TOO_COMMON':
			return 'That password is too easy to guess. Choose another.';
		case 'PASSWORD_ALREADY_SET':
			return 'This account already has a password. Sign in with it.';
		case 'NOT_LOGGED_IN':
			return 'Sign in again, then choose a password.';
		default:
			return 'Something went wrong. Please try again.';
	}
}

export function authErrorMessage(userError: {
	error: string;
	retryAfterMs?: number;
	minimumLength?: number;
	maximumLength?: number;
}): string {
	return describeAuthError(userError.error, userError);
}
