<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { useAuth, useConvexClient, useQuery } from 'convex-svelte';
	import { api } from '../../../../convex/_generated/api';
	import { AFTER_LOGIN_KEY, getAuth } from '#lib/auth.svelte.ts';
	import { actionError, eventTypeLabel, formatBudget } from '#lib/format.ts';

	const convexAuth = useAuth();
	const session = getAuth();
	const client = useConvexClient();
	const token = $derived(page.params.token ?? '');
	const preview = useQuery(api.events.previewInvite, () => (token === '' ? 'skip' : { token }));
	const access = useQuery(api.users.accountAccess, () =>
		session.isAuthenticated ? {} : 'skip',
	);

	let error = $state<string | null>(null);
	let joining = $state(false);
	let started = false;

	const expired = $derived(
		preview.data?.expiresAt !== null &&
			preview.data?.expiresAt !== undefined &&
			preview.data.expiresAt < Date.now(),
	);

	$effect(() => {
		if (session.isLoading || !session.isAuthenticated || !preview.data || started) return;
		if (access.isLoading || !access.data?.hasPassword || !access.data.hasProfile) {
			if (access.data && (!access.data.hasPassword || !access.data.hasProfile)) {
				sessionStorage.setItem(AFTER_LOGIN_KEY, page.url.pathname);
			}
			return;
		}
		if (expired || preview.data.consumed || preview.data.status === 'complete') return;
		started = true;
		void join();
	});

	async function join() {
		joining = true;
		error = null;
		try {
			const result = await client.mutation(api.events.join, { token });
			await goto(resolve('/events/[eventId]', { eventId: result.eventId }));
		} catch (cause) {
			error = actionError(cause);
			joining = false;
		}
	}

	function askToSignIn() {
		sessionStorage.setItem(AFTER_LOGIN_KEY, page.url.pathname);
		void goto(resolve('/'));
	}
</script>

<svelte:head>
	<title>Join · Gift Exchange</title>
</svelte:head>

{#if preview.isLoading}
	<p class="text-muted">Checking the invite…</p>
{:else if preview.error}
	<p class="alert" role="alert">{preview.error.message}</p>
{:else if !preview.data}
	<section class="card mt-6">
		<h1 class="font-display text-4xl">Invite not found</h1>
		<p class="mt-2 text-sm text-muted">Ask the organizer for a fresh link.</p>
	</section>
{:else}
	<section class="card mt-6 space-y-3">
		<p class="text-xs tracking-[0.14em] text-muted uppercase">
			{eventTypeLabel(preview.data.type)} · {preview.data.year}
		</p>
		<h1 class="font-display text-5xl leading-none">{preview.data.name}</h1>
		{#if formatBudget(preview.data.budget)}
			<p class="text-sm text-muted">Budget {formatBudget(preview.data.budget)}</p>
		{/if}
		{#if expired}
			<p class="alert">This invite has expired.</p>
		{:else if preview.data.consumed}
			<p class="alert">This one-time invite has already been used.</p>
		{:else if error}
			<p class="alert" role="alert">{error}</p>
		{:else if session.isAuthenticated && access.data?.hasPassword === false}
			<p class="text-sm text-muted">Choose a password to finish signing in.</p>
		{:else if session.isAuthenticated && access.data?.hasProfile === false}
			<p class="text-sm text-muted">Add your name to finish signing in.</p>
		{:else if joining || (session.isAuthenticated && (convexAuth.isLoading || access.isLoading))}
			<p class="text-sm text-muted">Joining the exchange…</p>
		{:else if !session.isAuthenticated && !session.isLoading}
			<button class="btn btn-primary" type="button" onclick={askToSignIn}>Sign in to join</button>
		{/if}
	</section>
{/if}
