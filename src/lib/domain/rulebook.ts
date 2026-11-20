/**
 * The rulebook the app carries: the book's own table of contents as a two-level index, each
 * entry holding its text as blocks. Generated from the rulebook PDF by
 * `scripts/importRulebook.mjs` - see `docs/functional-spec/01-navigation-flow.md`, Screen 1c.
 */

import type { ArmyTextSegment } from './army';

/**
 * A paragraph of rule text, a heading that sits inside its parent entry's body, a subtitle the
 * importer promotes out of run-on prose (the numbered key of a sample card, an attribute name, an
 * entry of a reference list), the book's ordered size chain as one row per size, a table the book
 * prints as one (an item's example profile), or a figure: a screenshot of the book's own diagram
 * under `static/rulebook/`, its caption carried as the image's alt text because the book's
 * captions are baked into the picture.
 *
 * A paragraph's `text` is always the whole sentence, so a plain render and any text search read
 * it as-is; `segments` carries the same text split at its cross-references, and is present only
 * when the paragraph holds a link. Those come from the chapters generated out of the app's own
 * catalogs, so a linked word in the rulebook resolves to the same popup the unit card opens.
 */
export type RulebookBlock =
	| { kind: 'h' | 'sub'; text: string }
	| { kind: 'p'; text: string; segments?: ArmyTextSegment[] }
	| { kind: 'list'; items: string[] }
	| { kind: 'terms'; items: { term: string; text: string }[] }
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
