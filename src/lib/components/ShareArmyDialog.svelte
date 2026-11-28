<script lang="ts">
	import { armyShareUrl, chiyoArmyCommand, qrCodeFits } from '$lib/domain';
	import { onEscapeKey } from './escapeKey';
	import QrCode from './QrCode.svelte';

	type Props = {
		/** The share code of the list being shared. */
		code: string;
		/** The app's own origin, so the QR's deep link opens this deployment. */
		origin: string;
		onClose: () => void;
	};

	let { code, origin, onClose }: Props = $props();

	let view = $state<'menu' | 'qr'>('menu');
	let copied = $state<{ text: string; ok: boolean } | null>(null);
	let closing = $state(false);

	// The backdrop darkens one frame late so the open has a from-state; the card's dialog-in
	// animation covers the same beat from the other side.
	let shown = $state(false);
	$effect(() => {
		const frame = requestAnimationFrame(() => (shown = true));
		return () => cancelAnimationFrame(frame);
	});

	function closeThen(done: () => void): void {
		if (closing) return;
		closing = true;
		setTimeout(done, 220);
	}

	// Escape unwinds the QR view first and only closes the dialog on a second press.
	$effect(() =>
		onEscapeKey(() => {
			if (view === 'qr') {
				view = 'menu';
				copied = null;
			} else {
				closeThen(onClose);
			}
		})
	);

	async function copy(text: string): Promise<void> {
		try {
			await navigator.clipboard.writeText(text);
			copied = { text, ok: true };
		} catch {
			// Clipboard unavailable (permissions, insecure context) — the text stays selectable.
			copied = { text, ok: false };
		}
	}

	const shareUrl = $derived(armyShareUrl(origin, code));
	const qrFits = $derived(qrCodeFits(shareUrl));

	const actionButton =
		'w-full rounded-xl border-2 border-sky-500/50 bg-slate-900/40 px-4 py-3 text-sm font-semibold text-sky-100 transition hover:bg-sky-500/10 active:bg-sky-500/20';
</script>

<div
	role="presentation"
	class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 px-6 backdrop-blur-sm transition-opacity duration-200 {shown &&
	!closing
		? 'opacity-100'
		: 'opacity-0'} {closing ? 'dialog-closing' : ''}"
	onclick={(e) => {
		if (e.target === e.currentTarget) closeThen(onClose);
	}}
>
	<div
		class="dialog-card flex max-h-[80dvh] w-full max-w-sm flex-col overflow-y-auto overscroll-contain rounded-2xl border border-slate-700/50 bg-slate-800/80 p-5 backdrop-blur"
		role="dialog"
		aria-label="Share Army"
	>
		<h2 class="text-center text-lg font-semibold text-slate-100">Share Army</h2>
		{#if view === 'menu'}
			<div class="mt-4 flex flex-col gap-2">
				<button type="button" class={actionButton} onclick={() => void copy(code)}>
					Copy Army Code
				</button>
				<button
					type="button"
					class={actionButton}
					onclick={() => void copy(chiyoArmyCommand(code))}
				>
					Copy Chiyo Bot Link
				</button>
				<button
					type="button"
					class={actionButton}
					onclick={() => {
						view = 'qr';
						copied = null;
					}}
				>
					Generate QR Code
				</button>
			</div>
			{#if copied}
				<div class="mt-3 rounded-xl border border-slate-600/60 bg-slate-900/60 px-3 py-2">
					{#if copied.ok}
						<p class="text-xs font-semibold text-emerald-300">Copied to clipboard ✓</p>
					{:else}
						<p class="text-xs font-semibold text-orange-300">
							Clipboard unavailable — long-press the text below to copy it.
						</p>
					{/if}
					<p class="mt-1 font-mono text-xs break-all text-sky-100 select-all">{copied.text}</p>
				</div>
			{/if}
		{:else}
			<div class="mt-4">
				{#if qrFits}
					<QrCode value={shareUrl} label="QR code opening this army in the app" />
					<p class="mt-3 text-center text-xs text-slate-300">
						Scan with a phone camera to open this army in the app.
					</p>
				{:else}
					<p class="text-center text-sm text-orange-300">
						This list is too long for a QR code — copy its link instead.
					</p>
					<button type="button" class={actionButton + ' mt-3'} onclick={() => void copy(shareUrl)}>
						Copy Army Link
					</button>
				{/if}
				<p class="mt-3 font-mono text-xs break-all text-sky-100 select-all">{shareUrl}</p>
				{#if copied}
					<div class="mt-2 rounded-xl border border-slate-600/60 bg-slate-900/60 px-3 py-2">
						{#if copied.ok}
							<p class="text-xs font-semibold text-emerald-300">Copied to clipboard ✓</p>
						{:else}
							<p class="text-xs font-semibold text-orange-300">
								Clipboard unavailable — long-press the link above to copy it.
							</p>
						{/if}
					</div>
				{/if}
				<button
					type="button"
					class="mt-3 w-full rounded-xl px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-700/40 active:bg-slate-700/60"
					onclick={() => {
						view = 'menu';
						copied = null;
					}}
				>
					← Back
				</button>
			</div>
		{/if}
		<button
			type="button"
			class="mt-4 w-full rounded-xl bg-sky-300 px-6 py-2 font-semibold text-slate-950 transition hover:bg-sky-200 active:bg-sky-200"
			onclick={() => closeThen(onClose)}
		>
			Close
		</button>
	</div>
</div>
