<script lang="ts">
	import { resolve } from '$app/paths';
	import RuleDemo3D, { type RuleDemoToken } from '$lib/components/RuleDemo3D.svelte';

	// The movement prototype: one coin, a straight six-inch walk across an eight-inch table.
	// A route of its own so the experiment stays out of the app's entry bundle entirely.
	const tokens: RuleDemoToken[] = [{ id: 'the model', from: [1, 3], to: [7, 3] }];
</script>

<div class="flex min-h-dvh flex-col items-center gap-6 px-4 pt-6 pb-10">
	<header class="flex w-full max-w-xl items-center justify-between">
		<h1 class="text-lg font-bold text-slate-100">Movement lab</h1>
		<a href={resolve('/')} class="text-sm font-medium text-red-300 underline">Back to the app</a>
	</header>
	<div
		class="w-full max-w-xl rounded-2xl border border-slate-700/50 bg-slate-900/85 p-4 backdrop-blur"
	>
		<RuleDemo3D
			{tokens}
			squares={8}
			caption="Core Rules v1.6 — Movement: the model walks its M in a straight line"
			durationMs={2400}
		/>
	</div>
</div>
