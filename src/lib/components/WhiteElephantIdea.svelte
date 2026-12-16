<script lang="ts">
	import { anotherElephantIdea, WHITE_ELEPHANT_IDEAS } from '../../../convex/interests';

	let index = $state(Math.floor(Math.random() * WHITE_ELEPHANT_IDEAS.length));
	const idea = $derived(WHITE_ELEPHANT_IDEAS[index] ?? WHITE_ELEPHANT_IDEAS[0]);

	function another() {
		index = anotherElephantIdea(index);
	}
</script>

<section class="elephant-card">
	<p class="elephant-tag">One terrible idea</p>
	{#key index}
		<p class="elephant-idea idea-swap">{idea}</p>
	{/key}
	<p class="mt-3 max-w-sm text-sm text-muted">Bring it. Someone will absolutely steal it.</p>
	<button class="btn btn-primary mt-5" type="button" onclick={another}>Worse, please</button>
</section>
