/**
 * The scheme factions' panel hues: the tabletop RAL colours the army surfaces wear, plus
 * Goblin mint for Monster Factions - the combined Oni + Goblin deck, which has no army colour
 * of its own (ruled 2026-12-02). Literal hexes, the playerAccent precedent; the colocated spec
 * guards the five shared ids against the army configs so the two surfaces cannot drift.
 */
const SCHEME_FACTION_COLORS: Record<string, string> = {
	'helian-league': '#FDF4E3',
	'coalition-of-thenion': '#76689A',
	'sand-kingdoms': '#21888F',
	'empire-of-soga': '#75151E',
	'monster-factions': '#006F3D',
	'adventurers-guild': '#DDC49A'
};

/** The hue a scheme faction's panels wear; an unknown faction falls back to slate. */
export function schemeFactionColor(factionId: string): string {
	return SCHEME_FACTION_COLORS[factionId] ?? '#94a3b8';
}
