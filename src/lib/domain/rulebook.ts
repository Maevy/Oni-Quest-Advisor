/**
 * The rulebook the app carries: the book's own table of contents as a two-level index, each
 * entry holding its text as blocks. Generated from the rulebook PDF by
 * `scripts/importRulebook.mjs` - see `docs/functional-spec/01-navigation-flow.md`, Screen 1c.
 */

/** A paragraph of rule text, or a heading that sits inside its parent entry's body. */
export type RulebookBlock = { kind: 'p' | 'h'; text: string };

export type RulebookEntry = {
	id: string;
	/** The app's numbering: sections 1..n in the book's order, subtopics n.m. */
	number: string;
	title: string;
	blocks: RulebookBlock[];
	/** Sections carry their subtopics; subtopics carry none, and the JSON omits the key. */
	children?: RulebookEntry[];
};

export type RulebookSection = RulebookEntry & { children: RulebookEntry[] };

export type Rulebook = {
	/** The rulebook edition the content was generated from, e.g. "1.6". */
	version: string;
	sections: RulebookSection[];
};
