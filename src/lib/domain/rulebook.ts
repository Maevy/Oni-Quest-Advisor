/**
 * The rulebook the app carries: the book's own table of contents as a two-level index, each
 * entry holding its text as blocks. Generated from the rulebook PDF by
 * `scripts/importRulebook.mjs` - see `docs/functional-spec/01-navigation-flow.md`, Screen 1c.
 */

/**
 * A paragraph of rule text, a heading that sits inside its parent entry's body, a subtitle the
 * importer promotes out of run-on prose (the numbered key of a sample card, an attribute name),
 * the book's ordered size chain as one row per size, a table the book prints as one (an item's
 * example profile), or a figure: a screenshot of the book's own diagram under
 * `static/rulebook/`, its caption carried as the image's alt text because the book's captions are
 * baked into the picture.
 */
export type RulebookBlock =
	| { kind: 'p' | 'h' | 'sub'; text: string }
	| { kind: 'ladder'; steps: { name: string; letter: string; dimensions: string }[] }
	| { kind: 'aside'; tone: 'hint' | 'note' | 'example'; text: string }
	| { kind: 'table'; headers: string[]; rows: string[][] }
	| { kind: 'figure'; src: string; caption: string };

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
