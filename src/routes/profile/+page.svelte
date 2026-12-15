<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { useAuth, useConvexClient, useQuery } from 'convex-svelte';
	import { api } from '../../../convex/_generated/api';
	import InterestPicker from '#lib/components/InterestPicker.svelte';
	import { actionError } from '#lib/format.ts';

	const auth = useAuth();
	const client = useConvexClient();
	const viewer = useQuery(api.users.viewer, () => (auth.isAuthenticated ? {} : 'skip'));

	let name = $state('');
	let interests = $state<string[]>([]);
	let customInterests = $state('');
	let ready = $state(false);
	let pending = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);

	$effect(() => {
		if (!auth.isLoading && !auth.isAuthenticated) void goto(resolve('/'));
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
		try {
			await client.mutation(api.users.updateProfile, {
				name,
				interests,
				customInterests: customInterests.trim() === '' ? undefined : customInterests,
			});
			saved = true;
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Profile · Gift Exchange</title>
</svelte:head>

{#if auth.isLoading || viewer.isLoading}
	<p class="text-muted">Loading your profile…</p>
{:else if viewer.error}
	<p class="alert" role="alert">{viewer.error.message}</p>
{:else if viewer.data}
	<form class="space-y-5" onsubmit={save}>
		<header>
			<h1 class="font-display text-5xl">Your profile</h1>
			{#if viewer.data.email}
				<p class="mt-2 text-sm text-muted">{viewer.data.email}</p>
			{/if}
			<p class="mt-2 max-w-lg text-sm text-muted">
				Your name and interests are visible to people who share an exchange with you. They help with
				gift ideas.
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
			<button class="btn btn-primary" type="submit" disabled={pending}>
				{pending ? 'Saving…' : 'Save profile'}
			</button>
			{#if saved}
				<p class="text-sm text-pine">Saved.</p>
			{/if}
		</div>
	</form>
{/if}
