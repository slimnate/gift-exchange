<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { setupConvex, setupAuth } from 'convex-svelte';
	import { PUBLIC_CONVEX_URL } from '$app/env/public';
	import { setupAppAuth } from '#lib/auth.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const convex = setupConvex(PUBLIC_CONVEX_URL);
	const auth = setupAppAuth(convex, PUBLIC_CONVEX_URL);

	setupAuth(() => ({
		isLoading: auth.isLoading,
		isAuthenticated: auth.isAuthenticated,
		fetchAccessToken: (args) => auth.fetchAccessToken(args),
	}));

	async function signOut() {
		await auth.signOut();
		await goto(resolve('/'));
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Gift Exchange</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pb-16">
	<header class="flex items-center justify-between gap-3 py-5">
		<a
			href={auth.isAuthenticated ? resolve('/events') : resolve('/')}
			class="font-display text-[1.7rem] leading-none"
		>
			Gift Exchange
		</a>
		{#if auth.isAuthenticated}
			<nav class="flex items-center gap-2 text-sm">
				<a class="btn btn-quiet px-3 py-2" href={resolve('/events')}>Exchanges</a>
				<a class="btn btn-quiet px-3 py-2" href={resolve('/profile')}>Profile</a>
				<button class="btn btn-quiet px-3 py-2" type="button" onclick={signOut}>Sign out</button>
			</nav>
		{/if}
	</header>
	<main class="flex-1">
		{@render children()}
	</main>
</div>
