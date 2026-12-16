<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { DEFAULT_MIN_PASSWORD_LENGTH } from '@convex-dev/auth/methods/email-password';
	import { consumeAfterLogin, getAuth } from '#lib/auth.svelte.ts';
	import { authErrorMessage } from '#lib/format.ts';

	const auth = getAuth();
	const code = $derived(page.url.searchParams.get('code'));

	let password = $state('');
	let confirm = $state('');
	let pending = $state(false);
	let ready = $state(false);
	let message = $state('Checking this link…');
	let failed = $state(false);
	let started = false;

	function continueSignedIn() {
		const dest = consumeAfterLogin();
		if (dest.kind === 'join') {
			void goto(resolve('/join/[token]', { token: dest.token }));
			return;
		}
		void goto(resolve('/events'));
	}

	$effect(() => {
		if (auth.isLoading || started) return;
		started = true;
		const emailCode = code;
		if (!emailCode) {
			message = 'This link is incomplete. Use the link from your email.';
			failed = true;
			return;
		}
		void (async () => {
			const result = await auth.checkPasswordReset(emailCode);
			if (result.status === 'error') {
				failed = true;
				message = authErrorMessage(result.userError);
				return;
			}
			ready = true;
		})();
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		const emailCode = code;
		if (!emailCode) return;
		if (password !== confirm) {
			message = 'Those passwords do not match.';
			failed = true;
			return;
		}
		pending = true;
		failed = false;
		const result = await auth.completePasswordReset(emailCode, password);
		pending = false;
		if (result.status === 'error') {
			failed = true;
			message = authErrorMessage(result.userError);
			return;
		}
		continueSignedIn();
	}
</script>

<svelte:head>
	<title>Reset password · Gift Exchange</title>
</svelte:head>

<section class="card mt-10 max-w-md">
	<h1 class="font-display text-4xl">{ready && !failed ? 'Choose a new password' : 'Reset password'}</h1>
	{#if !ready}
		<p class="mt-3 text-sm leading-relaxed" role={failed ? 'alert' : undefined}>{message}</p>
		{#if failed}
			<a class="btn btn-primary mt-5" href={resolve('/')}>Back to sign in</a>
		{/if}
	{:else}
		<p class="mt-3 text-sm leading-relaxed">
			Use at least {DEFAULT_MIN_PASSWORD_LENGTH} characters. This signs you in and replaces the old
			password.
		</p>
		<form class="mt-5 space-y-4" onsubmit={submit}>
			<label class="field">
				<span>New password</span>
				<input
					class="input"
					type="password"
					autocomplete="new-password"
					required
					minlength={DEFAULT_MIN_PASSWORD_LENGTH}
					bind:value={password}
					disabled={pending}
				/>
			</label>
			<label class="field">
				<span>Confirm password</span>
				<input
					class="input"
					type="password"
					autocomplete="new-password"
					required
					bind:value={confirm}
					disabled={pending}
				/>
			</label>
			{#if failed}
				<p class="alert" role="alert">{message}</p>
			{/if}
			<button class="btn btn-pine w-full" type="submit" disabled={pending}>
				{pending ? 'Saving…' : 'Save password'}
			</button>
		</form>
	{/if}
</section>
