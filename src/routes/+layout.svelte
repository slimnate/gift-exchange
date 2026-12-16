<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { setupConvex, setupAuth, useQuery } from 'convex-svelte';
	import { PUBLIC_CONVEX_URL } from '$app/env/public';
	import { api } from '../../convex/_generated/api';
	import { setupAppAuth } from '#lib/auth.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let menuOpen = $state(false);
	let menuButton = $state<HTMLButtonElement | null>(null);

	const convex = setupConvex(PUBLIC_CONVEX_URL);
	const auth = setupAppAuth(convex, PUBLIC_CONVEX_URL);

	setupAuth(() => ({
		isLoading: auth.isLoading,
		isAuthenticated: auth.isAuthenticated,
		fetchAccessToken: (args) => auth.fetchAccessToken(args),
	}));

	const access = useQuery(api.users.accountAccess, () => (auth.isAuthenticated ? {} : 'skip'));
	const needsPassword = $derived(auth.isAuthenticated && access.data?.hasPassword === false);
	const needsProfile = $derived(
		auth.isAuthenticated && access.data?.hasPassword === true && access.data.hasProfile === false,
	);
	const homeHref = $derived(
		!auth.isAuthenticated
			? resolve('/')
			: needsPassword
				? resolve('/create-password')
				: needsProfile
					? resolve('/profile')
					: resolve('/events'),
	);

	$effect(() => {
		if (needsPassword && page.route.id !== '/create-password') {
			void goto(resolve('/create-password'));
			return;
		}
		if (needsProfile && page.route.id !== '/profile') {
			void goto(resolve('/profile'));
		}
	});

	$effect(() => {
		page.url.pathname;
		menuOpen = false;
	});

	function closeIfCurrent(event: MouseEvent) {
		const href = event.currentTarget instanceof HTMLAnchorElement ? event.currentTarget.href : '';
		if (!href) return;
		if (new URL(href).pathname === page.url.pathname) menuOpen = false;
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !menuOpen) return;
		menuOpen = false;
		menuButton?.focus();
	}

	async function signOut() {
		menuOpen = false;
		await auth.signOut();
		await goto(resolve('/'));
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Gift Exchange</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

{#snippet navLinks(stacked: boolean)}
	{#if access.data?.hasPassword && access.data.hasProfile}
		<a
			class="btn btn-quiet {stacked ? 'w-full justify-start px-4 py-3' : 'px-3 py-2'}"
			href={resolve('/events')}
			onclick={closeIfCurrent}>Exchanges</a
		>
		<a
			class="btn btn-quiet {stacked ? 'w-full justify-start px-4 py-3' : 'px-3 py-2'}"
			href={resolve('/profile')}
			onclick={closeIfCurrent}>Profile</a
		>
	{/if}
	<button
		class="btn btn-quiet {stacked ? 'w-full justify-start px-4 py-3' : 'px-3 py-2'}"
		type="button"
		onclick={signOut}>Sign out</button
	>
{/snippet}

<div class="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pb-16">
	<header class="py-5">
		<div class="flex items-center justify-between gap-3">
			<a href={homeHref} class="font-display text-[1.7rem] leading-none">Gift Exchange</a>
			{#if auth.isAuthenticated}
				<button
					bind:this={menuButton}
					class="btn btn-quiet px-3 py-2 md:hidden"
					type="button"
					aria-expanded={menuOpen}
					aria-controls="site-menu"
					aria-label={menuOpen ? 'Close menu' : 'Open menu'}
					onclick={() => (menuOpen = !menuOpen)}
				>
					<svg class="size-5" viewBox="0 0 24 24" aria-hidden="true">
						{#if menuOpen}
							<path
								d="M6 6l12 12M18 6L6 18"
								fill="none"
								stroke="currentColor"
								stroke-width="1.8"
								stroke-linecap="round"
							/>
						{:else}
							<path
								d="M4 7h16M4 12h16M4 17h16"
								fill="none"
								stroke="currentColor"
								stroke-width="1.8"
								stroke-linecap="round"
							/>
						{/if}
					</svg>
				</button>
				<nav class="hidden items-center gap-2 text-sm md:flex">
					{@render navLinks(false)}
				</nav>
			{/if}
		</div>
		{#if auth.isAuthenticated && menuOpen}
			<nav id="site-menu" class="mt-3 flex flex-col gap-2 border-t border-line pt-3 md:hidden">
				{@render navLinks(true)}
			</nav>
		{/if}
	</header>
	<main class="flex-1">
		{@render children()}
	</main>
</div>
