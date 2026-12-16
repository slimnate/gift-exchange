<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { useConvexClient, useQuery } from 'convex-svelte';
	import { api } from '../../../convex/_generated/api';
	import { consumeAfterLogin, getAuth } from '#lib/auth.svelte.ts';
	import { authErrorMessage } from '#lib/format.ts';

	const auth = getAuth();
	const client = useConvexClient();
	const access = useQuery(api.users.accountAccess, () => (auth.isAuthenticated ? {} : 'skip'));

	const minPasswordLength = 8;

	let password = $state('');
	let confirm = $state('');
	let showPassword = $state(false);
	let showConfirm = $state(false);
	let pending = $state(false);
	let error = $state<string | null>(null);
	let left = false;

	function continueSignedIn() {
		if (left) return;
		left = true;
		const dest = consumeAfterLogin();
		if (dest.kind === 'join') {
			void goto(resolve('/join/[token]', { token: dest.token }));
			return;
		}
		void goto(resolve('/events'));
	}

	$effect(() => {
		if (auth.isLoading || access.isLoading) return;
		if (!auth.isAuthenticated) {
			void goto(resolve('/'));
			return;
		}
		if (!access.data?.hasPassword) return;
		if (!access.data.hasProfile) {
			void goto(resolve('/profile'));
			return;
		}
		continueSignedIn();
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		if (password !== confirm) {
			error = 'Those passwords do not match.';
			return;
		}
		pending = true;
		try {
			const result = await client.mutation(api.auth.setInitialPassword, { password });
			if (!result.success) {
				error = authErrorMessage(result.userError);
				pending = false;
			}
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Something went wrong. Please try again.';
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Choose a password · Gift Exchange</title>
</svelte:head>

{#snippet visibilityIcon(shown: boolean)}
	{#if shown}
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
			<path d="M3 3l18 18" />
			<path d="M10.6 6.2A10.6 10.6 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-3.1 3.8" />
			<path d="M6.2 6.2C3.6 8 2 12 2 12s3.5 7 10 7a10.7 10.7 0 0 0 4-.8" />
			<path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
		</svg>
	{:else}
		<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
			<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
			<circle cx="12" cy="12" r="3" />
		</svg>
	{/if}
{/snippet}

<section class="card mt-10 max-w-md">
	<h1 class="font-display text-4xl">Choose a password</h1>
	<p class="mt-3 text-sm leading-relaxed">
		You'll sign in with this password and your email from now on. Use at least
		{minPasswordLength} characters.
	</p>
	<form class="mt-5 space-y-4" onsubmit={submit}>
		<label class="field">
			<span>Password</span>
			<div class="password-field">
				<input
					class="input"
					type={showPassword ? 'text' : 'password'}
					autocomplete="new-password"
					required
					minlength={minPasswordLength}
					bind:value={password}
					disabled={pending}
				/>
				<button
					class="password-toggle"
					type="button"
					aria-label={showPassword ? 'Hide password' : 'Show password'}
					aria-pressed={showPassword}
					disabled={pending}
					onclick={() => (showPassword = !showPassword)}
				>
					{@render visibilityIcon(showPassword)}
				</button>
			</div>
		</label>
		<label class="field">
			<span>Confirm password</span>
			<div class="password-field">
				<input
					class="input"
					type={showConfirm ? 'text' : 'password'}
					autocomplete="new-password"
					required
					minlength={minPasswordLength}
					bind:value={confirm}
					disabled={pending}
				/>
				<button
					class="password-toggle"
					type="button"
					aria-label={showConfirm ? 'Hide password' : 'Show password'}
					aria-pressed={showConfirm}
					disabled={pending}
					onclick={() => (showConfirm = !showConfirm)}
				>
					{@render visibilityIcon(showConfirm)}
				</button>
			</div>
		</label>
		{#if error}
			<p class="alert" role="alert">{error}</p>
		{/if}
		<button class="btn btn-pine w-full" type="submit" disabled={pending}>
			{pending ? 'Saving…' : 'Save password'}
		</button>
	</form>
</section>
