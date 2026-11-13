import type { Rulebook } from '$lib/domain';

let rulebook: Promise<Rulebook> | null = null;

/**
 * The rulebook text is ~200 KB, so it lives in its own chunk and loads on first entry to the
 * rulebook screen, exactly like the army catalogs. Generated content, hence the assertion -
 * `scripts/importRulebook.mjs` is the only thing that writes it.
 */
export function loadRulebook(): Promise<Rulebook> {
	rulebook ??= import('./content/rulebook/rulebook.json').then(
		(module) => module.default as unknown as Rulebook
	);
	return rulebook;
}
