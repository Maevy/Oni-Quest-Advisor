/**
 * Chip styling per spell element - literal class strings so Tailwind sees them. Shared by the
 * unit card's spellcraft popup and the Spellbook, the way seat colours live in playerAccent:
 * one recipe, so the two surfaces cannot drift apart.
 */
const ELEMENT_CHIP_CLASSES: Record<string, string> = {
	elder: 'border-violet-400/30 bg-violet-400/10 text-violet-300',
	air: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
	earth: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
	divine: 'border-yellow-300/30 bg-yellow-300/10 text-yellow-200',
	fire: 'border-red-400/30 bg-red-400/10 text-red-300',
	profane: 'border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-300',
	water: 'border-blue-400/30 bg-blue-400/10 text-blue-300'
};

/** The chip recipe for an element; an unknown element falls back to slate. */
export function elementChipClasses(element: string): string {
	return ELEMENT_CHIP_CLASSES[element] ?? 'border-slate-500/30 bg-slate-500/10 text-slate-100';
}

/** The element as a label: the capitalized id ('fire' -> 'Fire'). */
export function elementName(element: string): string {
	return element.charAt(0).toUpperCase() + element.slice(1);
}
