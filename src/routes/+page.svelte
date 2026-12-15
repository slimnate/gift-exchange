<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { useQuery } from 'convex-svelte';
	import { api } from '../../convex/_generated/api';
	import { AFTER_LOGIN_KEY, getAuth } from '#lib/auth.svelte.ts';
	import { describeAuthError } from '#lib/format.ts';

	const auth = getAuth();
	const emailStatus = useQuery(api.emails.emailConfigured, {});

	let email = $state('');
	let pending = $state(false);
	let sentTo = $state<string | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		if (auth.isLoading || !auth.isAuthenticated) return;
		const next = sessionStorage.getItem(AFTER_LOGIN_KEY);
		sessionStorage.removeItem(AFTER_LOGIN_KEY);
		if (next?.startsWith('/join/')) {
			const token = decodeURIComponent(next.slice('/join/'.length));
			void goto(resolve('/join/[token]', { token }));
			return;
		}
		void goto(resolve('/events'));
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		pending = true;
		const result = await auth.sendMagicLink(email.trim());
		pending = false;
		if (result.success) {
			sentTo = email.trim();
			return;
		}
		const retryAfterMs =
			result.userError.error === 'RATE_LIMITED' ? result.userError.retryAfterMs : undefined;
		error = describeAuthError(result.userError.error, retryAfterMs);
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
		Secret Santa or white elephant for a small group. Sign in with a link we email you.
	</p>

	<div class="card mt-8 max-w-md">
		{#if emailStatus.data && !emailStatus.data.configured}
			<div class="alert mb-4" role="alert">
				Email sign-in needs a Resend API key on the Convex deployment. Set
				<code>RESEND_API_KEY</code>, <code>SENDER_EMAIL</code>, and optionally
				<code>SITE_URL</code> with <code>npx convex env set</code>.
			</div>
		{/if}

		{#if sentTo}
			<h2 class="font-display text-3xl">Check your email</h2>
			<p class="mt-2 text-sm leading-relaxed">
				We sent a sign-in link to <strong>{sentTo}</strong>. It works for 10 minutes, in this
				browser.
			</p>
			<button class="btn btn-quiet mt-4" type="button" onclick={() => (sentTo = null)}>
				Use another address
			</button>
		{:else}
			<form class="space-y-4" onsubmit={submit}>
				<label class="field">
					<span>Email</span>
					<input
						class="input"
						type="email"
						autocomplete="email"
						required
						bind:value={email}
						disabled={pending}
					/>
				</label>
				{#if error}
					<p class="alert" role="alert">{error}</p>
				{/if}
				<button
					class="btn btn-primary w-full"
					type="submit"
					disabled={pending || emailStatus.data?.configured === false}
				>
					{pending ? 'Sending…' : 'Email me a link'}
				</button>
			</form>
		{/if}
	</div>
</section>
