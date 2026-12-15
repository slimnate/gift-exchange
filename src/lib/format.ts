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

export function statusLabel(status: 'setup' | 'drawn' | 'active' | 'complete'): string {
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

export function describeAuthError(error: string, retryAfterMs?: number): string {
	switch (error) {
		case 'INVALID_EMAIL':
			return 'That email address does not look valid.';
		case 'RATE_LIMITED':
			return `Too many attempts. Try again in ${Math.max(1, Math.ceil((retryAfterMs ?? 0) / 60_000))} minutes.`;
		case 'MISSING_SECRET':
			return 'Open the link in the same browser where you asked for it, or request a new one here.';
		case 'INVALID_CHALLENGE':
			return 'This link has expired or already been used. Request a new one.';
		case 'INCORRECT_CODE':
			return 'Open the newest email we sent you.';
		default:
			return 'Something went wrong. Please try again.';
	}
}
