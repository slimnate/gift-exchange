<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { useConvexClient, useQuery } from 'convex-svelte';
	import { api } from '../../convex/_generated/api';
	import { consumeAfterLogin, getAuth } from '#lib/auth.svelte.ts';
	import { authErrorMessage } from '#lib/format.ts';

	const auth = getAuth();
	const client = useConvexClient();
	const emailStatus = useQuery(api.emails.emailConfigured, {});
	const access = useQuery(api.users.accountAccess, () => (auth.isAuthenticated ? {} : 'skip'));

	let email = $state('');
	let password = $state('');
	let pending = $state(false);
	let step = $state<'email' | 'password' | 'linkSent' | 'resetSent'>('email');
	let error = $state<string | null>(null);
	let redirected = false;

	function continueSignedIn() {
		const dest = consumeAfterLogin();
		if (dest.kind === 'join') {
			void goto(resolve('/join/[token]', { token: dest.token }));
			return;
		}
		void goto(resolve('/events'));
	}

	$effect(() => {
		if (redirected || auth.isLoading || !auth.isAuthenticated) return;
		if (access.isLoading || !access.data?.hasPassword || !access.data.hasProfile) return;
		redirected = true;
		continueSignedIn();
	});

	function useAnotherAddress() {
		step = 'email';
		password = '';
		error = null;
	}

	async function submitEmail(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		pending = true;
		const address = email.trim();
		try {
			const begun = await client.mutation(api.auth.beginSignIn, { email: address });
			if (begun.next === 'error') {
				error = authErrorMessage(begun.userError);
				return;
			}
			if (begun.next === 'password') {
				step = 'password';
				return;
			}
			const sent = await auth.sendMagicLink(address);
			if (!sent.success) {
				error = authErrorMessage(sent.userError);
				return;
			}
			step = 'linkSent';
		} finally {
			pending = false;
		}
	}

	async function submitPassword(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		pending = true;
		const result = await auth.signInWithPassword(email.trim(), password);
		pending = false;
		if (result.status === 'error') {
			error = authErrorMessage(result.userError);
		}
	}

	async function sendReset() {
		error = null;
		pending = true;
		const result = await auth.sendPasswordReset(email.trim());
		pending = false;
		if (!result.success) {
			error = authErrorMessage(result.userError);
			return;
		}
		step = 'resetSent';
	}
</script>

<svelte:head>
	<title>Sign in · Gift Exchange</title>
</svelte:head>

<section class="pt-6 sm:pt-14">
	<p class="text-sm font-medium tracking-[0.16em] text-pine uppercase">Family exchange</p>
	<h1 class="font-display mt-2 max-w-xl text-5xl leading-[0.95] sm:text-6xl">
		Wishlists in the open. Matches kept quiet.
	</h1>
	<p class="mt-4 max-w-lg text-lg text-muted">
		Secret Santa or white elephant for a small group. A new account starts with an email link, then a
		password. After that, sign in with your email and password.
	</p>

	<div class="card mt-8 max-w-md">
		{#if emailStatus.data && !emailStatus.data.configured}
			<div class="alert mb-4" role="alert">
				First-time sign-in and password reset need a Resend API key on the Convex deployment. Set
				<code>RESEND_API_KEY</code>, <code>SENDER_EMAIL</code>, and optionally
				<code>SITE_URL</code> with <code>npx convex env set</code>.
			</div>
		{/if}

		{#if auth.isLoading}
			<p class="text-sm text-muted">Loading…</p>
		{:else if auth.isAuthenticated && (access.error || (!access.isLoading && !access.data))}
			<p class="text-sm leading-relaxed">
				This browser has a sign-in that no longer matches an account.
			</p>
			<button class="btn btn-quiet mt-4" type="button" onclick={() => auth.signOut()}>
				Sign out
			</button>
		{:else if auth.isAuthenticated}
			<p class="text-sm text-muted">Signing you in…</p>
			<button class="btn btn-quiet mt-4" type="button" onclick={() => auth.signOut()}>
				Sign out
			</button>
		{:else if step === 'linkSent'}
			<h2 class="font-display text-3xl">Check your email</h2>
			<p class="mt-2 text-sm leading-relaxed">
				We sent a sign-in link to <strong>{email.trim()}</strong>. It works for 10 minutes, in this
				browser. After it opens, you'll choose a password for next time.
			</p>
			<button class="btn btn-quiet mt-4" type="button" onclick={useAnotherAddress}>
				Use another address
			</button>
		{:else if step === 'resetSent'}
			<h2 class="font-display text-3xl">Check your email</h2>
			<p class="mt-2 text-sm leading-relaxed">
				We sent a password reset link to <strong>{email.trim()}</strong>. It works for 10 minutes, in
				this browser.
			</p>
			<button class="btn btn-quiet mt-4" type="button" onclick={useAnotherAddress}>
				Use another address
			</button>
		{:else}
			<form class="space-y-4" onsubmit={step === 'password' ? submitPassword : submitEmail}>
				<label class="field">
					<span>Email</span>
					<input
						class="input"
						type="email"
						autocomplete="username"
						required
						bind:value={email}
						readonly={step === 'password'}
						disabled={pending}
					/>
				</label>
				{#if step === 'password'}
					<label class="field">
						<span>Password</span>
						<input
							class="input"
							type="password"
							autocomplete="current-password"
							required
							bind:value={password}
							disabled={pending}
						/>
					</label>
				{/if}
				{#if error}
					<p class="alert" role="alert">{error}</p>
				{/if}
				<button class="btn btn-pine w-full" type="submit" disabled={pending}>
					{#if pending}
						{step === 'password' ? 'Signing in…' : 'Continuing…'}
					{:else}
						{step === 'password' ? 'Sign in' : 'Continue'}
					{/if}
				</button>
				{#if step === 'password'}
					<button class="btn btn-quiet w-full" type="button" disabled={pending} onclick={sendReset}>
						Email me a reset link
					</button>
					<button class="btn btn-quiet w-full" type="button" disabled={pending} onclick={useAnotherAddress}>
						Use another address
					</button>
				{/if}
			</form>
		{/if}
	</div>
</section>
