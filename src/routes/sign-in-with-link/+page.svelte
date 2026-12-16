<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getAuth } from '#lib/auth.svelte.ts';
	import { authErrorMessage } from '#lib/format.ts';

	const auth = getAuth();
	const code = $derived(page.url.searchParams.get('code'));

	let message = $state('Signing you in…');
	let failed = $state(false);
	let started = false;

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
			const result = await auth.signInWithCode(emailCode);
			if (result.status === 'complete') {
				await goto(resolve('/create-password'));
				return;
			}
			failed = true;
			message = authErrorMessage(result.userError);
		})();
	});
</script>

<svelte:head>
	<title>Signing in · Gift Exchange</title>
</svelte:head>

<section class="card mt-10 max-w-md">
	<h1 class="font-display text-4xl">{failed ? 'Could not sign you in' : 'One moment'}</h1>
	<p class="mt-3 text-sm leading-relaxed" role={failed ? 'alert' : undefined}>{message}</p>
	{#if failed}
		<a class="btn btn-primary mt-5" href={resolve('/')}>Ask for a new link</a>
	{/if}
</section>
