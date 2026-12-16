<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { useAuth, useConvexClient, useQuery } from 'convex-svelte';
	import { api } from '../../../convex/_generated/api';
	import InterestPicker from '#lib/components/InterestPicker.svelte';
	import { consumeAfterLogin, getAuth } from '#lib/auth.svelte.ts';
	import { actionError } from '#lib/format.ts';

	const auth = useAuth();
	const session = getAuth();
	const client = useConvexClient();
	const viewer = useQuery(api.users.viewer, () => (auth.isAuthenticated ? {} : 'skip'));
	const access = useQuery(api.users.accountAccess, () => (auth.isAuthenticated ? {} : 'skip'));

	let name = $state('');
	let interests = $state<string[]>([]);
	let customInterests = $state('');
	let ready = $state(false);
	let pending = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);
	let leaveAfterSave = $state(false);
	let left = false;

	const firstVisit = $derived(access.data?.hasProfile === false);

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
		if (!auth.isLoading && !auth.isAuthenticated) void goto(resolve('/'));
	});

	$effect(() => {
		if (!leaveAfterSave || access.isLoading || !access.data?.hasProfile) return;
		continueSignedIn();
	});

	$effect(() => {
		if (!viewer.data || ready) return;
		name = viewer.data.name ?? '';
		interests = [...viewer.data.interests];
		customInterests = viewer.data.customInterests ?? '';
		ready = true;
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		error = null;
		saved = false;
		const finishingSetup = access.data?.hasProfile === false;
		try {
			await client.mutation(api.users.updateProfile, {
				name,
				interests,
				customInterests: customInterests.trim() === '' ? undefined : customInterests,
			});
			if (finishingSetup) {
				leaveAfterSave = true;
				return;
			}
			saved = true;
		} catch (cause) {
			error = actionError(cause);
		} finally {
			if (!leaveAfterSave) pending = false;
		}
	}
</script>

<svelte:head>
	<title>{firstVisit ? 'Welcome' : 'Profile'} · Gift Exchange</title>
</svelte:head>

{#if auth.isLoading || viewer.isLoading || (auth.isAuthenticated && access.isLoading)}
	<p class="text-muted">Loading your profile…</p>
	<button class="btn btn-quiet mt-4" type="button" onclick={() => session.signOut()}>
		Sign out
	</button>
{:else if viewer.error}
	<p class="alert" role="alert">{viewer.error.message}</p>
{:else if viewer.data}
	<form class="space-y-5" onsubmit={save}>
		<header>
			<h1 class="font-display text-5xl">{firstVisit ? 'Welcome' : 'Your profile'}</h1>
			{#if viewer.data.email}
				<p class="mt-2 text-sm text-muted">{viewer.data.email}</p>
			{/if}
			<p class="mt-2 max-w-lg text-sm text-muted">
				{#if firstVisit}
					Add your name and interests before you join an exchange. People you share an exchange with
					can see them, and they help with gift ideas.
				{:else}
					Your name and interests are visible to people who share an exchange with you. They help with
					gift ideas.
				{/if}
			</p>
		</header>
		<label class="field">
			<span>Name</span>
			<input class="input" required maxlength="60" bind:value={name} />
		</label>
		<div class="space-y-2">
			<p class="text-sm font-medium text-muted">Interests</p>
			<InterestPicker bind:selected={interests} />
		</div>
		<label class="field">
			<span>Anything else</span>
			<textarea
				class="textarea"
				maxlength="500"
				bind:value={customInterests}
				placeholder="Allergies, sizes, things to avoid…"
			></textarea>
		</label>
		{#if error}
			<p class="alert" role="alert">{error}</p>
		{/if}
		<div class="flex items-center gap-3">
			<button class="btn btn-pine" type="submit" disabled={pending}>
				{pending ? 'Saving…' : firstVisit ? 'Continue' : 'Save profile'}
			</button>
			{#if saved}
				<p class="text-sm text-pine">Saved.</p>
			{/if}
		</div>
	</form>
{/if}
