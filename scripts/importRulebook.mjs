// Turns the producer dump (data-import/rulebook-lines.json, written by dumpRulebookLines.mjs)
// into the app's rulebook content at src/lib/data/content/rulebook/rulebook.json.
//
// Structure comes from the book's own table of contents, transcribed below: its page numbers cut
// every body, level 1 is a chapter, level 2 an index entry, and level 3 a heading that stays
// inside its parent's text because the app's index is two levels deep. Bodies re-flow wrapped
// lines into paragraphs using the PDF's own leading; a column change continues a paragraph, a
// leading jump starts a new one.
//
// Reading order per page is a top band (chapter titles, centred headings and full-width intro
// lines, which sit above the columns), then the left column, then the right. Three text-layer
// faults are repaired on the way, each visible in the dump: two column-top headings that share a
// baseline arrive glued into one line ("RULES IN GENERAL EFFECT"), and headings wrap across two
// lines ("DETERMINE THE GAME" / "SIZE").
//
// Dropped as chrome, not content: page numbers (digits-only lines), running heads (the chapter
// name in 7-8pt at a page edge) and the back-cover copyright/advertisement block. Kept: figure
// captions and Note lines - they are text, and the captions' figures are simply not carried.
//
// Entries are keyed by their TOC position, never by title: the book lists UPGRADES twice (a
// subtopic of Playing the Game and a chapter of its own), and a title-keyed map lets the second
// silently overwrite the first.
//
// Run: node scripts/importRulebook.mjs   (then npx prettier --write on the output)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DUMP = 'data-import/rulebook-lines.json';
const OUT = 'src/lib/data/content/rulebook/rulebook.json';

// The main menu's Rulebook does not carry the whole book: these chapters stay out of the app.
const EXCLUDED = new Set(
	[
		'Foreword',
		'Introduction',
		'Sample Quests',
		'Useful Tips',
		'Major Factions & Play-styles',
		'What Next?'
	].map((t) => norm(t))
);

const VERSION = '1.6';
const COLUMN_SPLIT = 135; // left-column lines start at x ~31-58, right-column ones at ~209-227
const BAND_CROSS = 205; // a line starting in the left margin and reaching past here is full-width

function norm(text) {
	return text.toLowerCase().replace(/[^a-z0-9)]/g, '');
}

const isChrome = (text) => /^\d+$/.test(text) || text.startsWith('©') || /Northern Wind/.test(text);

const pages = JSON.parse(readFileSync(DUMP, 'utf8'));

/** Top band first, then the left column, then the right - each top to bottom. */
function readingOrder(page) {
	const centre = page.w / 2;
	const byY = (a, b) => b.y - a.y;
	const band = [];
	const left = [];
	const right = [];
	for (const line of page.lines) {
		const width = line.w ?? 0;
		// Full-width: starts in the left margin and reaches into the right column's x range, or
		// sits centred over both columns. A left-column line is ~150pt wide and stops short.
		const spans = line.x < 100 && line.x + width > BAND_CROSS;
		const centred = Math.abs(line.x + width / 2 - centre) < 25;
		if (spans || centred) band.push(line);
		else if (line.x < COLUMN_SPLIT) left.push(line);
		else right.push(line);
	}
	return [...band.sort(byY), ...left.sort(byY), ...right.sort(byY)];
}

// Two column-top headings on one baseline arrive as a single line; split them back apart, the
// second half joining the right column at the same height so the reading order stays correct.
// The split point is counted in normalised characters, so it has to be walked back to the raw
// text - the line's spaces are not in the norm.
function rawPrefixLength(text, normLength) {
	let counted = 0;
	for (let i = 0; i < text.length; i++) {
		if (/[a-z0-9)]/i.test(text[i])) counted += 1;
		if (counted === normLength) return i + 1;
	}
	return text.length;
}

function splitGluedHeadings(page, titlesOnPage) {
	const norms = titlesOnPage.map((t) => norm(t));
	const out = [];
	for (const line of page.lines) {
		const key = norm(line.t);
		const first = norms.find((n) => key.startsWith(n) && key.length > n.length);
		const rest = first ? key.slice(first.length) : '';
		const second = rest.length >= 4 ? norms.find((n) => n.startsWith(rest)) : undefined;
		if (first && second) {
			const cut = rawPrefixLength(line.t, first.length);
			// Column-top geometry for the halves: the first heads the left column, the second the
			// right, so the reading order puts each above its own column's body.
			out.push({ ...line, w: 150, t: line.t.slice(0, cut) });
			out.push({ ...line, x: 224, w: 150, t: line.t.slice(cut) });
			continue;
		}
		out.push(line);
	}
	return out;
}

// ---------------------------------------------------------------- the table of contents
// Transcribed once from the book's own contents pages (rulebook.pdf pages 2-3, Core Rules v1.6)
// and reviewed against them: the TOC's typography is too irregular to parse - entries wrap with
// the page number on either half or on both, one chapter ("RULES IN GENERAL") carries no number
// at all, and the three levels' font sizes swap between the two pages.
const TOC = [
	[1, 'FOREWORD', 4],
	[1, 'INTRODUCTION', 5],
	[1, 'CORE GAME ELEMENTS', 6],
	[2, 'MODELS', 6],
	[2, 'MODEL PROFILES', 6],
	[2, 'DICE ROLLS', 17],
	[3, 'ATTRIBUTE ROLL', 17],
	[3, 'ATTACK ROLL', 17],
	[3, 'DAMAGE ROLL', 17],
	[3, 'REROLL', 17],
	[2, 'MODIFIERS', 18],
	[2, 'DISTANCE & MEASUREMENT', 18],
	[3, 'MODES OF MEASURING', 18],
	[3, 'BASE CONTACT', 19],
	[2, 'MOVEMENT', 20],
	[3, 'GENERAL RULES OF MOVEMENT', 20],
	[2, 'LINE OF SIGHT', 20],
	[2, 'AWARENESS', 22],
	[2, 'STATES', 22],
	[2, 'ACTIONS', 22],
	[2, 'ACTIVATION POINTS', 23],
	[2, 'ACTIVE & REACTIVE ROLE', 24],
	[2, 'REACH (RCH)', 24],
	[2, 'CASTING AURA', 24],
	[2, 'TEMPLATES & AoE', 25],
	[3, 'TEMPLATE KINDS & PLACEMENT', 25],
	[2, 'STRIKES & HITS', 26],
	[3, 'STRIKES & TEMPLATES', 27],
	[3, 'CRITICAL HIT', 27],
	[2, 'CONFRONTATION', 28],
	[3, 'CONFRONTATION ROLL', 28],
	[2, 'DAMAGE & WOUNDS', 28],
	[3, 'FALL DAMAGE', 29],
	[2, 'SPELLS & MAGIC', 30],
	[3, 'MANA COUNTERS', 30],
	[3, 'THE 5 TYPES OF SPELLS', 30],
	[1, 'PLAYING THE GAME', 33],
	[2, 'GAME SETUP', 33],
	[2, 'QUEST SELECTION', 33],
	[2, 'DETERMINE THE GAME SIZE', 33],
	[2, 'CREATING A PARTY', 33],
	[2, 'LEADER', 34],
	[2, 'UPGRADES', 34],
	[2, 'FIELD SETUP', 34],
	[2, 'PLAYER COUNT', 35],
	[2, 'FORMAT OF PLAY', 35],
	[2, 'INITIATIVE CHECK', 36],
	[2, 'DEPLOYMENT', 36],
	[1, 'GAME SEQUENCE', 37],
	[2, 'TURN PHASE', 38],
	[3, 'ACTIVE PLAYER', 38],
	[3, 'REACTIVE PLAYER', 38],
	[2, 'TACTICAL PHASE', 39],
	[2, 'ACTIVATION SEQUENCE', 39],
	[2, '1) ACTIVATION STEP', 39],
	[2, '2) MOVEMENT STEP', 39],
	[2, '3) REACTION STEP', 40],
	[3, 'REACTION', 40],
	[3, 'ATTACK OF OPPORTUNITY', 40],
	[3, 'REACTION AGAINST SHROUDED OR FLYING MODELS', 41],
	[2, '4) ACTION STEP', 41],
	[2, '5) RESOLUTION STEP', 42],
	[1, 'HOSTILES', 43],
	[2, 'TURN ORDER OF HOSTILES', 43],
	[2, 'HOSTILE TURN', 44],
	[1, 'RULES IN GENERAL', 47],
	[2, 'EFFECT', 47],
	[2, 'ADVANCED RULES', 47],
	[2, 'BROKEN MORALE', 47],
	[2, 'CHARACTERS', 47],
	[2, 'END OF THE GAME', 47],
	[2, 'FRIENDLY FIRE', 47],
	[2, 'MONSTER FACTIONS', 48],
	[2, 'NEWER EDITIONS OF THE GAME’S RULES', 48],
	[2, 'PRIORITY OVER THE CORE RULES', 48],
	[2, 'RECOVERY CHECK', 48],
	[1, 'LIST OF MOVEMENT', 49],
	[2, 'NORMAL MOVEMENT', 49],
	[3, 'IDLE', 49],
	[2, 'SPECIAL MOVEMENT', 49],
	[3, 'CLIMB', 49],
	[3, 'WALK', 49],
	[3, 'JUMP', 50],
	[3, 'RUN', 50],
	[1, 'LIST OF ACTIONS', 51],
	[2, 'NORMAL ACTIONS', 51],
	[3, 'ASSIST', 51],
	[3, 'ATTACK', 51],
	[3, 'MELEE ATTACK', 52],
	[3, 'RANGED ATTACK', 53],
	[3, 'DEATH BLOW', 55],
	[3, 'DODGE', 55],
	[3, 'INTERACT', 56],
	[3, 'NOTHING', 56],
	[3, 'PERCEIVE', 56],
	[3, 'TRADE', 56],
	[2, 'SPECIAL ACTIONS', 57],
	[3, 'ISSUE A DUEL', 57],
	[3, 'RITUAL', 58],
	[3, 'UNCOVER', 58],
	[1, 'STATES', 59],
	[1, 'CLASSES', 63],
	[1, 'SKILLS', 65],
	[1, 'TRAITS', 68],
	[1, 'COMBAT ARTS', 73],
	[1, 'ENVIRONMENTS', 74],
	[2, 'ENVIRONMENT TYPES', 74],
	[1, 'MOUNTED RULES', 77],
	[1, 'SETTING UP YOUR FIELD', 79],
	[1, 'SCHEMES', 80],
	[1, 'UPGRADES', 86],
	[1, 'SAMPLE QUESTS', 94],
	[1, 'USEFUL TIPS', 99],
	[1, 'GLOSSARY', 100],
	[1, 'MAJOR FACTIONS & PLAY-STYLES', 102],
	[1, 'WHAT NEXT?', 104],
	[1, 'INDEX', 107]
];

const entries = TOC.map(([level, title, page], index) => ({ index, level, title, page }));
const indexEntries = entries.filter((e) => e.level <= 2); // the app index's two levels
const chapterTitles = new Set(entries.filter((e) => e.level === 1).map((e) => norm(e.title)));
const subHeadings = new Set(entries.filter((e) => e.level === 3).map((e) => norm(e.title)));

// ---------------------------------------------------------------- locate every heading in the body
for (const page of pages) {
	page.order = readingOrder({
		w: page.w,
		lines: splitGluedHeadings(
			page,
			entries.filter((e) => e.page === page.n).map((e) => e.title)
		)
	});
}

const located = new Map(); // entry index -> { page, index }
const spans = new Map(); // page number -> Map<heading line index, span end index>
const warnings = [];
for (const page of pages) spans.set(page.n, new Map());
for (const entry of indexEntries) {
	const page = pages.find((p) => p.n === entry.page);
	const lines = page ? page.order : [];
	const wanted = norm(entry.title);
	// 10pt is the smallest heading in the book; body prose is 9.7-9.8 and notes are 8.
	let start = lines.findIndex((l) => l.h >= 10 && norm(l.t) === wanted);
	let end = start;
	if (start < 0) {
		// A wrapped heading: the first line is a prefix of the title and the next lines finish it.
		start = lines.findIndex(
			(l) => l.h >= 10 && wanted.startsWith(norm(l.t)) && norm(l.t).length >= 6
		);
		end = start;
		let acc = start >= 0 ? norm(lines[start].t) : '';
		while (start >= 0 && acc !== wanted && end + 1 < lines.length) {
			const next = norm(lines[end + 1].t);
			if (!wanted.startsWith(acc + next)) break;
			acc += next;
			end += 1;
		}
	}
	if (start < 0) {
		warnings.push(`heading not found: "${entry.title}" on page ${entry.page}`);
		start = 0;
		end = -1;
	}
	located.set(entry.index, { page: entry.page, index: start });
	if (end > start) spans.get(entry.page).set(start, end);
}

// Global document order of the index entries, so a body knows where it ends.
const ordered = [...indexEntries].sort((a, b) => {
	const la = located.get(a.index);
	const lb = located.get(b.index);
	return la.page - lb.page || la.index - lb.index;
});

// ---------------------------------------------------------------- collect the bodies
const body = new Map(); // entry index -> blocks
for (const entry of ordered) body.set(entry.index, []);

let current = null; // entry index being filled, or null inside an excluded chapter
let orderIndex = 0; // how far through `ordered` we are
const fired = new Set();

for (const page of pages) {
	const lines = page.order;
	const pageSpans = spans.get(page.n);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const text = line.t.trim();
		if (text === '' || isChrome(text)) continue;

		const key = norm(text);
		// An index entry's heading: it cuts the previous body and titles the next one. Excluded
		// chapters cut too, but collect nothing until the next kept heading.
		const nextEntry = ordered[orderIndex];
		if (process.argv.includes('--debug6') && page.n === 6 && i < 6) {
			console.log(
				`  i=${i} h=${line.h} key=${key} next=${nextEntry ? nextEntry.title : '-'} at=${nextEntry ? located.get(nextEntry.index).index : -1}`
			);
		}
		if (
			nextEntry &&
			located.get(nextEntry.index).page === page.n &&
			located.get(nextEntry.index).index === i
		) {
			current = EXCLUDED.has(norm(nextEntry.title)) ? null : nextEntry.index;
			fired.add(nextEntry.index);
			orderIndex += 1;
			i = pageSpans.get(i) ?? i; // the rest of a wrapped heading is not body text
			continue;
		}
		if (line.h <= 8 && chapterTitles.has(key)) continue; // running head
		if (current === null) continue;

		const blocks = body.get(current);
		if (subHeadings.has(key) && line.h >= 10) {
			blocks.push({ kind: 'h', text });
			continue;
		}
		const previous = lines[i - 1];
		const sameColumn = previous && Math.abs(previous.x - line.x) <= 5;
		const paragraphGap =
			previous && sameColumn && previous.y - line.y > 1.5 * Math.max(previous.h, line.h);
		const last = blocks[blocks.length - 1];
		const currentTitle = norm(entries[current].title);
		// The book's index is a list, not prose: one line, one block, never re-flowed.
		if (!last || last.kind === 'h' || paragraphGap || currentTitle === 'index') {
			blocks.push({ kind: 'p', text });
		} else {
			last.text += ' ' + text;
		}
	}
}

// ---------------------------------------------------------------- shape the content
let sectionNumber = 0;
let keptSection = null;
const result = [];
for (const entry of ordered) {
	if (entry.level === 1) {
		keptSection = EXCLUDED.has(norm(entry.title))
			? null
			: {
					id: '',
					number: '',
					title: entry.title,
					blocks: body.get(entry.index) ?? [],
					children: []
				};
		if (keptSection) {
			sectionNumber += 1;
			keptSection.id = `rb-${sectionNumber}`;
			keptSection.number = String(sectionNumber);
			result.push(keptSection);
		}
		continue;
	}
	if (!keptSection) {
		warnings.push(`subtopic outside any kept section: "${entry.title}"`);
		continue;
	}
	keptSection.children.push({
		id: `${keptSection.id}.${keptSection.children.length + 1}`,
		number: `${keptSection.number}.${keptSection.children.length + 1}`,
		title: entry.title,
		blocks: body.get(entry.index) ?? []
	});
}

// ---------------------------------------------------------------- reviewed callout and figure repairs
// The sample-card diagrams carry numbered dots, and the text layer emits those numbers as lines of
// their own ("7. 8. 10. 9.") or glued onto the start of the next real line. They are diagram chrome,
// not text: bare runs go everywhere, and in an entry that carries the book's own diagrams as
// screenshots a glued leading run is stripped from the prose too. Where a reviewed passage is cut,
// the entry's figures take its place, so the numbered key that explains the dots keeps sitting
// beside the picture it belongs to.
const CALLOUT_RUN = /^(\d{1,2}\.\s*)+/;
const GLUED_CALLOUTS = /^\d{1,2}\.\s*\d{1,2}\./; // two or more, so a prose list item survives
const isCalloutsOnly = (text) => {
	const run = text.match(CALLOUT_RUN);
	return run !== null && text.slice(run[0].length).trim() === '';
};

// Screenshots of the book's own diagrams, served from static/rulebook/ and written there by
// scripts/importRulebookImages.mjs from the inbox of page screenshots. The caption is alt text:
// the book's captions are baked into the picture, so a visible one would say it twice.
const FIGURES = {
	'rb-1.2': [
		{ src: '/rulebook/datacard-front.jpg', caption: 'Front of the card' },
		{ src: '/rulebook/datacard-back.jpg', caption: 'Back of the card' },
		{
			src: '/rulebook/datacard-2-front.jpg',
			caption: 'Front of the card, Bladebrethren Elite',
			after: 'Some models have unique abilities displayed in this section'
		},
		{
			src: '/rulebook/datacard-2-back.jpg',
			caption: 'Back of the card, Bladebrethren Elite',
			after: 'Some models have unique abilities displayed in this section'
		},
		{
			src: '/rulebook/size-comparison.jpg',
			caption: 'The seven model sizes as silhouettes at their base dimensions, 25mm to 100mm',
			after: 'size-ladder'
		}
	]
};

// Prose the app does not carry, keyed by entry id and matched by normalised prefix; the entry's
// figures are inserted where the passage left.
const DROPPED_PASSAGES = {
	'rb-1.2': ['a companion app called guild hall']
};

// The book's own picture captions arrive in the text layer as small-caps mangle, glued onto the
// sentence before them or standing alone with the diagram's callout numbers after them. Where the
// picture itself is carried as a screenshot the caption is chrome: strip it, and drop a paragraph
// that is left holding nothing but callout numbers.
const CAPTION_CHROME = {
	'rb-1.2': ['Front oF thE CArd', 'BACk oF thE CArd']
};

// A trailing run of diagram dots, with or without a level suffix ("3.1. 4.2. 3. 13. 6.").
const TRAILING_CALLOUT_RUN = /(\s*\d{1,2}(?:\.\d{1,2})?\.)+$/;

// Reviewed prose surgery on one paragraph, matched by prefix: chrome stripped off either end, or
// the words the column order amputated from it appended back on.
const PROSE_FIXES = {
	'rb-1.2': [
		{ cut: 'Available Stratagems can be found', stripEnd: 'callouts' },
		{ cut: '15. There are two types of Stratagems', stripStart: '15. ' },
		{ cut: '(X) It represents the available space', stripStart: '(X) ' },
		{
			// The column order amputated this sentence twice: its closing "Reaction)." turned up
			// welded to the front of 13's paragraph, and the full stop between its two sentences
			// never arrived at all.
			cut: 'A model can only have one Item',
			replace: ['Category equipped A model', 'Category equipped. A model'],
			append: ' Reaction).'
		},
		{
			cut: 'Affiliation is indicated',
			stripTail: ' eMPire oF SogA H eliAn leAgue C onSuMAble:',
			append: ' cards.'
		}
	]
};

// Two halves of one sentence the column order filed apart: the tail paragraph is appended to the
// paragraph that ends mid-sentence, and dropped.
const JOINS = {
	'rb-1.2': [['You do not need to unequip other', 'Items to use a Consumable.']]
};

// Column-order debris: banner labels and item-table rows with no complete sentence in them.
const DROPPED_FRAGMENTS = {
	'rb-1.2': [
		'Reaction).',
		'Short Bow Two-Handed T',
		'Grapeshot Targetless.',
		'cards. SAnD KingDoMS C oAlition oF Ranged, 3 0 Consumable tHenion',
		'neutrAloni goblin otHer exAMPle: WAter, eArtH eleMent (C reAtureS)'
	]
};

// Blocks that belong to another entry's diagram, dropped whole by kind and exact text.
const DROPPED_BLOCKS = {
	'rb-1.2': [
		{ kind: 'h', text: 'REROLL' },
		{ kind: 'p', text: 'roll result.' }
	]
};

// Attribute-shaped labels that are not stats: they carry the same `ABC (Word): sentence` shape as
// the eleven attributes, so they earn the same subtitle treatment. Reviewed per entry, because
// the shape alone is not safe book-wide — a parenthetical mid-sentence would be cut in two.
const EXTRA_KEYS = {
	'rb-1.2': ['QTY', 'WGT']
};

// The four category labels of 14's example table, stranded as orphan paragraphs: each is the
// heading of the sentence that follows it two blocks on, so it becomes that sentence's subtitle.
const CATEGORY_HEADINGS = {
	'rb-1.2': [
		['WeAPonS', 'Weapons', 'Weapons give an Attack'],
		['SHielDS', 'Shields', 'Shields provide a passive'],
		['ACCeSSory', 'Accessories', 'Accessories provide a passive'],
		['C onSuMAbleS', 'Consumables', 'After use, no matter if the Action']
	]
};

/** The eight columns every example item profile in the book is printed with. */
const ITEM_PROFILE = ['Name', 'Effect', 'PW', 'RCH', 'STK', 'TYPE', 'QTY', 'WGT'];

// Where the dump's column order scrambled a page beyond repair - five 8-column item tables, their
// headings, descriptions, a note and an example box interleaved into three unreadable paragraphs
// and two orphans - the passage is transcribed from the book instead: the matched paragraphs are
// dropped and the reviewed blocks take the first one's place. Text here is the book's, verbatim.
const TRANSCRIPTIONS = {
	'rb-1.2': [
		{
			drop: [
				'Note: If a model has a Two-Handed Weapon',
				'WeAPon 1: Sword',
				'ACCeSSory: Staff +1 Strike',
				'unequipped.'
			],
			blocks: [
				{
					kind: 'p',
					text: 'Note: If a model has a Two-Handed Weapon listed highest in the model’s Inventory, while the Shield is listed second, the model will have the Two-Handed Weapon equipped and thus Shield unequipped.'
				},
				{
					kind: 'p',
					text: 'Example: The Throwing Trait on an Item means that such an Item can be used to perform a Ranged Attack, while the Bleed Trait forces a wounded target into the Bleeding State, etc.'
				},
				{ kind: 'sub', text: 'EXAMPLES OF ITEMS AND THEIR PROFILES' },
				{ kind: 'sub', text: 'WEAPON 1: SWORD' },
				{
					kind: 'table',
					headers: ITEM_PROFILE,
					rows: [['Sword', '-', 'T', '1"', 'STA', 'Melee, Weapon', '1', '1']]
				},
				{
					kind: 'p',
					text: 'The Sword is a Weapon which can be used to perform Melee Attacks. It has no particular effect, with Power equal to the wearer’s Toughness, capable of hitting targets up to 1’’ away, and has an amount of Strikes equal to the wearer’s Stamina. In this case, Quantity and Weight imposed on the wearer’s Inventory is 1. (More on Melee Attacks on page 52.)'
				},
				{ kind: 'sub', text: 'WEAPON 2: SHORT BOW' },
				{
					kind: 'table',
					headers: ITEM_PROFILE,
					rows: [['Short Bow', 'Two-Handed', 'T', '0-20":0 / 21-40":-6', 'STA', 'Ranged', '1', '2']]
				},
				{
					kind: 'p',
					text: 'In terms of damage, the Short Bow is similar to the Sword. However, unlike the Sword, the Short Bow is a Ranged Weapon, thus it can be used for Ranged Attacks. It has a Trait listed under its effects. Ranged Weapon’s Reach is different from other types of Weapons, as it displays sets of intervals with their respective modifiers imposed on the model’s Accuracy. The Short Bow is capable of attacking targets up to 40 inches away, but will impose a -6 negative modifier to the user’s Accuracy when shooting at targets that are more than 20 inches away. Its Strike is equal to the wearer’s Stamina. While its quantity is 1, the bow and its arrows take up a bit more of the model’s Inventory, thus its Weight is 2. (More on Ranged Attack on page 53.)'
				},
				{ kind: 'sub', text: 'ACCESSORY: STAFF OF SORCERIES' },
				{
					kind: 'table',
					headers: ITEM_PROFILE,
					rows: [
						[
							'Staff of Sorceries',
							'+1 STK when casting Sorceries',
							'-',
							'-',
							'-',
							'Accessory',
							'1',
							'2'
						]
					]
				},
				{
					kind: 'p',
					text: 'Staff of Sorceries is an Accessory. While it has no particular Power, Reach or Strike value, it grants its effect to the wearer as long as it is equipped.'
				},
				{ kind: 'sub', text: 'SHIELD' },
				{
					kind: 'table',
					headers: ITEM_PROFILE,
					rows: [
						[
							'Shield',
							'-3 to incoming Melee Attacks to the Front, +3 to ARM against Ranged Attacks to the Front',
							'-',
							'0"',
							'-',
							'Melee, Shield',
							'1',
							'2'
						]
					]
				},
				{
					kind: 'p',
					text: 'As defined in the rules above, when the wearer has a shield equipped, it automatically becomes affected by its effect. Therefore, any frontal Melee Attack towards the wearer will suffer a -3 modifier (namely to its Offense or Defense). In addition, the wearer will also have +3 Armor when dealing with frontal Ranged Attacks. Instead of attacking with a Weapon, the wearer may also attempt to perform a Shield Bash, damaging and knocking back the target. Note that in order to effectively use the Shield for a Melee Attack, the wearer should be in Base Contact with the target, as its Reach is 0’’.'
				},
				{ kind: 'sub', text: 'CONSUMABLE: GRAPESHOT' },
				{
					kind: 'table',
					headers: ITEM_PROFILE,
					rows: [
						[
							'Grapeshot',
							'Targetless',
							'12',
							'T, AoE: Circular L',
							'1',
							'Ranged, Consumable',
							'3',
							'0'
						]
					]
				},
				{
					kind: 'p',
					text: 'Grapeshot is a bomb, a Consumable. It has Reach equal to the user’s Toughness and has an Area of Effect of a large circular template. When using it for a Ranged Attack, the Targetless Trait allows the user to target any area on the field within its Reach (model’s Toughness), while the AoE: Circular L will affect any model inside the Large Circular template, centered on the targeted area. Affected models suffer a Hit with Power 12 if the Grapeshot lands successfully (or if they somehow failed to avoid the impact).'
				}
			]
		}
	]
};

// The card's attributes as the book's table lists them; the gate keeps a prose parenthesis like
// "In (the)" from being read as a row, and the set is what the small-caps dump is normalised to.
const ATTRIBUTES = new Set(['STA', 'SPD', 'ARM', 'HP', 'OFF', 'DEF', 'ACC', 'INT', 'AG', 'T', 'M']);

// Paragraphs the PDF's column order stranded away from their heading, moved back beside it.
const MOVES = {
	'rb-1.2': [
		{ text: 'Indicates how many models of the same profile', after: '6: LIMIT' },
		// The column order filed 15's heading in after its own prose.
		{ text: 'Affiliation is indicated', after: '15: AFFILIATION' }
	]
};

// Run-in headings the small-caps dump mangled, mapped to their correct words; the corrected
// heading becomes a subtitle so the sentence glued onto it stands on its own.
const RUN_IN_HEADINGS = {
	'rb-1.2': [['H itbox AnD Size', 'Hitbox and Size']]
};

const KEY_START = /^(\d+):\s*/;
// A key begins after a sentence end, or straight after a caps title word where the column order
// glued two keys together ("6: LIMIT 4: SIZE Indicates ...").
const KEY_BOUNDARY = /(?<=\.)\s+(?=\d+:\s)|(?<=[A-Z])\s+(?=\d+:\s[A-Z])/;
const ROW_BOUNDARY = /(?<=\.)\s+(?=[A-Za-z]{1,5}\s*\()/;
const ROW = /^([A-Za-z]{1,5})\s*\(([^)]*)\)\s*(.*)$/;
const ATTRIBUTE_HEADER = /^ATTRIBUTE\s+M\s?EANING\s+/i;
const CAPS_WORD = /^[A-Z0-9][A-Z0-9’'-]{1,}$/;
const LADDER_PART = /^([A-Za-z/]+) \(([A-Za-z])\) \(([^)]+)\)$/;

// The book flags its asides with a lead-in word; they become boxed blocks so they read apart from
// the rule text. Example carries its number ("Example 2:").
const ASIDE_PREFIX = /^(Hint|Note|Example(?:\s*\d+)?):/i;
const asideTone = (lead) => {
	const word = lead.toLowerCase().replace(/\s*\d+$/, '');
	return word === 'hint' ? 'hint' : word === 'note' ? 'note' : 'example';
};

/** "Small (S) (25mmx25mm) < Medium (M) (32mmx45mm) < ..." -> one step per size, or null when the
 *  paragraph is not the book's size chain: every part must parse, and there must be a chain. */
function parseLadder(text) {
	const parts = text.split(' < ');
	if (parts.length < 3) return null;
	const steps = parts.map((part) => part.match(LADDER_PART));
	if (steps.some((m) => m === null)) return null;
	return steps.map(([, name, letter, dimensions]) => ({ name, letter, dimensions }));
}

/** Where an `after`-anchored figure goes: an exact subtitle, the size ladder, or a prose prefix. */
const matchesAnchor = (block, anchor) =>
	block.kind === 'sub'
		? block.text === anchor
		: block.kind === 'ladder'
			? anchor === 'size-ladder'
			: block.kind === 'p' && norm(block.text).startsWith(norm(anchor));

/** "NAME The name of the model." -> ["NAME", "The name of the model."]: the title is the run of
 *  the book's caps words, the rest is the sentence that explains it. */
function splitKeyTitle(text) {
	const words = text.split(' ');
	let end = 0;
	while (end < words.length && CAPS_WORD.test(words[end])) end += 1;
	return [words.slice(0, end).join(' '), words.slice(end).join(' ')];
}

/** The small-caps dump's casing and its stray inner spaces ("D eFenSe", "HeAltH PointS") become
 *  one Title Case word per real word: "Defense", "Health Points". */
function titleCase(raw) {
	const tokens = raw.trim().split(/\s+/).filter(Boolean);
	const merged = [];
	for (let i = 0; i < tokens.length; i++) {
		if (tokens[i].length === 1 && i + 1 < tokens.length) {
			merged.push(tokens[i] + tokens[i + 1]);
			i += 1;
		} else {
			merged.push(tokens[i]);
		}
	}
	return merged.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/** The numbered key of a sample card is a list of subtitles, not prose: "1: NAME The name of the
 *  model." becomes a subtitle plus its sentence, a key can start mid-paragraph where the column
 *  order glued it onto the previous one, and 3's attribute table - header glued to its first row,
 *  two rows glued into one paragraph - becomes one subtitle and sentence per attribute. Attribute-
 *  shaped labels that are not stats (13's QTY and WGT) come in through `keys`. */
function structureCardKey(blocks, keys = new Set()) {
	const out = [];
	for (const block of blocks) {
		if (block.kind !== 'p') {
			out.push(block);
			continue;
		}
		for (const segment of block.text.split(KEY_BOUNDARY)) {
			const key = segment.match(KEY_START);
			if (key) {
				const [title, rest] = splitKeyTitle(segment.slice(key[0].length));
				out.push({ kind: 'sub', text: `${key[1]}: ${title}` });
				if (rest !== '') out.push({ kind: 'p', text: rest });
				continue;
			}
			const body = segment.replace(ATTRIBUTE_HEADER, '');
			for (const row of body.split(ROW_BOUNDARY)) {
				const m = row.match(ROW);
				const upper = m ? m[1].toUpperCase() : '';
				if (m && (ATTRIBUTES.has(upper) || keys.has(upper))) {
					out.push({ kind: 'sub', text: `${upper} (${titleCase(m[2])})` });
					// The eleven stats arrive without a colon ("STA (Stamina) Indicates …"); the
					// inventory's two labels keep theirs ("QTY (Quantity): indicates …"), so the
					// colon goes and the sentence is capitalised to match the stats' shape.
					const sentence = m[3].replace(/^:\s*/, '').trim();
					if (sentence !== '')
						out.push({
							kind: 'p',
							text: sentence.charAt(0).toUpperCase() + sentence.slice(1)
						});
				} else {
					const steps = parseLadder(row);
					out.push(steps ? { kind: 'ladder', steps } : { kind: 'p', text: row });
				}
			}
		}
	}
	return out;
}

// ------------------------------------------------- chapters the app's own catalogs carry better
// The reference lists are two-column pages, and the column order interleaved them past repair:
// names glued to the wrong description ("DEAD BLEEDING A model in this State must perform a
// Toughness roll…"), a chapter opening with orphaned sentence tails ("its base."), headings lost
// between columns, words cut mid-letter ("at the beginning of Whil"). Where the app already owns
// the same text as structured content - the catalogs the army builder and the rules popups read -
// the chapter is generated from those instead: one subtitle per entry, its rule text beneath, a
// level list for the leveled ones, and every cross-reference kept as a link. The chapter and the
// popup then quote one text, so the book and the unit card can never disagree.
const CATALOG_CHAPTERS = {
	'rb-9': 'classes.json',
	'rb-10': 'skills.json',
	'rb-11': 'traits.json',
	'rb-12': 'combat-arts.json'
};

const ROMAN_STEPS = [
	[10, 'X'],
	[9, 'IX'],
	[5, 'V'],
	[4, 'IV'],
	[1, 'I']
];

/** Roman level suffix, the way the game prints it (Fencing III, Charm II). */
function roman(level) {
	let rest = level;
	let out = '';
	for (const [value, symbol] of ROMAN_STEPS) {
		while (rest >= value) {
			out += symbol;
			rest -= value;
		}
	}
	return out;
}

const flatten = (segments) => segments.map((segment) => segment.text).join('');

/**
 * One paragraph of catalog rule text. `text` is always the whole sentence, so the plain renderer
 * and any text search read it without knowing about links; `segments` ride along only when a link
 * is actually in them, which keeps most of the JSON at one string per paragraph.
 */
function ruleParagraph(segments, prefix = '') {
	const text = prefix + flatten(segments);
	if (!segments.some((segment) => segment.link)) return { kind: 'p', text };
	return {
		kind: 'p',
		text,
		segments: prefix === '' ? segments : [{ text: prefix }, ...segments]
	};
}

/**
 * One catalog entry as the chapter reads it: its name as a subtitle, then its rules. Text lives in
 * `description` or in `levels` depending on the catalog - most traits carry a single level - so
 * both are read, and the roman prefix is printed only when an entry really has several levels
 * (Charm I/II, Fencing III); a lone level is the entry's whole rule and reads without one.
 */
function catalogBlocks(item) {
	const blocks = [{ kind: 'sub', text: item.name }];
	if (item.description?.length > 0) blocks.push(ruleParagraph(item.description));
	const levels = Object.keys(item.levels ?? {})
		.map(Number)
		.sort((a, b) => a - b);
	const numbered = levels.length > 1;
	for (const level of levels) {
		blocks.push(ruleParagraph(item.levels[level], numbered ? `${roman(level)}: ` : ''));
	}
	if (blocks.length === 1) warnings.push(`catalog entry carries no rule text: ${item.id}`);
	return blocks;
}

// ----------------------------------------------------- chapters transcribed from the book
// A chapter whose every dumped block is scrambled has nothing worth matching paragraph by
// paragraph, so the reviewed blocks below replace the entry outright. The text is the book's,
// transcribed from the page: one paragraph per printed line, a line that does not end a sentence
// being a wrap and joined to the one after it, and the book's bullet runs as `list` blocks. State
// names follow the app's own `UNIT_STATUS_LABELS` casing rather than the page's caps, so the
// chapter's headings match what the Battle Flower's status orbs are called.
const stateEntry = (name, ...blocks) => [{ kind: 'sub', text: name }, ...blocks];
const para = (text) => ({ kind: 'p', text });
const bullets = (items) => ({ kind: 'list', items });

/**
 * The glossary's terms, transcribed from pages 100–101 in the book's own alphabetical order. The
 * dump interleaved its two columns mid-word — "can do (Class, Skill, Trait, Combat Art, H it A
 * player spends an Activation Point to" — so the chapter becomes one definition list rather than
 * 33 competing headings: a glossary is read by walking down its terms.
 */
const GLOSSARY = [
	[
		'Ability',
		'An umbrella term for things a model can do (Class, Skill, Trait, Combat Art, Spellcraft, Special).'
	],
	[
		'Activation',
		'The spending of an Activation Point of a model and the initiation of an Activation Sequence.'
	],
	[
		'Activation Sequence',
		'One Activation Sequence consists of an Active model activating, performing a Movement, getting reacted to by the Reactive models, performing an Action and resolving the situation.'
	],
	['Activate', 'A player spends an Activation Point to activate a model.'],
	['Activated model', 'A model that declared Activation.'],
	['Active model', 'A model in its Active Role.'],
	[
		'Allied/Friendly Model',
		'A model that is either in your party or is a model of an ally - an allied player (and not of an opponent).'
	],
	['Alive Model', 'A model that is neither Dead nor Incapacitated.'],
	[
		'Away',
		'When a model moves away from an object, the distance between the model and the object must continuously increase.'
	],
	['Damage', 'Wounds dealt to a model.'],
	[
		'Directly Toward',
		'When a model moves directly toward an object, it must move along the shortest possible path between itself and the object.'
	],
	[
		'Enemy/Hostile Model',
		'Describes a model that isn’t an ally or a member of your party; it is the opponent’s/enemy’s/hostile model.'
	],
	['Hit', 'A successful Attack Roll is considered as delivering a Hit to the attacked model.'],
	[
		'HP VS Wound',
		'HP (Health Points): The health of a model, representing how many Wounds it can withstand before becoming Incapacitated. A Wound is the Damage a model takes from a Hit.'
	],
	[
		'Model',
		'A model is an individual entity which has its own profile and is represented by a miniature or a token on the field. Players recruit models into their Parties.'
	],
	[
		'Modified (attribute)',
		'When various Abilities, Items, Spells etc. modify attributes, the attribute that has been modified is called “modified attribute”. Modifiers are numbers that are added to or subtracted from the model’s default attribute value. Modifiers can also double or halve attribute values.'
	],
	['Party', 'The group of models a player has under their control.'],
	['Passive Effect', 'A continuous effect.'],
	['Player', 'A person playing the game.'],
	['React', 'To spend an Activation Point and declare Reaction against an activated model.'],
	['Reactive model', 'A model in its Reactive Role.'],
	['Reacting model', 'A model that declared Reaction.'],
	[
		'Secret/Private Information',
		'Information that does not need to be disclosed to other players.'
	],
	['Spellcasting', 'Another word for Casting Spells.'],
	['Spellcraft', 'Knowledge of magic and Spells.'],
	[
		'Strike',
		'The number of rolls a model can perform when targeting either a foe or an ally with the Attack or Assist Actions. Oftentimes, when performing an Attack/Assist, the roll itself can also be called a Strike.'
	],
	['Target', 'The model that is targeted.'],
	[
		'To declare',
		'To irrevocably commit or decide something. (For example, to declare an Attack means that the model will perform an Attack no matter what. This cannot be changed after the declaration was clearly set.)'
	],
	[
		'To target',
		'To designate a certain model to be the target (often of an Attack or other Action). Sometimes a part of terrain or scenery can be targeted instead of a model.'
	],
	[
		'Toward',
		'When a model moves toward an object, the distance between the model and the object must continuously decrease.'
	],
	[
		'Value (attribute value)',
		'The number that represents something, commonly a stat (statistic) found in the profiles.'
	],
	['Wearer', 'The model with an equipped Item in question.'],
	[
		'(X)',
		'A variable, that can be found with some abilities and effects. Throughout the text of a certain ability or effect, the X is substituted with a word (commonly a number, Trait, Size, Type, etc.) found in the brackets of that ability on the model’s profile.'
	]
].map(([term, text]) => ({ term, text }));

const TRANSCRIBED_CHAPTERS = {
	'rb-8': [
		...stateEntry(
			'Bleeding',
			para('A model in this State must perform a Toughness roll in its every Strategic Phase.'),
			para('A failed roll causes the model to suffer a Wound.')
		),
		...stateEntry(
			'Blinded',
			para(
				'A model in this State has no LoS (other than to itself) and cannot perform any Actions other than Assist, Dodge or Nothing.'
			)
		),
		...stateEntry(
			'Confused',
			para(
				'A model in this State has halved Offense, Defense, Accuracy, Intellect, Agility and Morale.'
			)
		),
		...stateEntry('Crippled', para('A model in this State has halved Speed and Agility.')),
		...stateEntry(
			'Crouched',
			para(
				'The Hitbox of a Crouched model becomes the size and volume of its base. While in this State, the model’s Speed and Armor value is halved and its Attack Strike value becomes 1.'
			),
			para(
				'Crouched models cannot make other models Engaged. During the Movement Step, a model in this State may only declare Walk or Idle.'
			),
			para(
				'In the Active Role, this State may be voluntarily canceled during the model’s Movement Step.'
			),
			para('This State may also be canceled with a Dodge.')
		),
		...stateEntry(
			'Dead',
			para('A Dead model’s Hitbox becomes the size and volume of its base.'),
			para(
				'A Dead model cannot receive Activation Points and cannot perform Activations nor Reactions.'
			),
			para(
				'Unless Stated otherwise, it cannot use or benefit from any Skills, Traits, Upgrades, Items etc.'
			),
			para(
				'Unless stated otherwise, it is ignored for all impacts like scoring in Quests, Ranged Friendly Fire, etc. and does not obstruct Movement, but a model may not end their Movement on top of a Dead model.'
			),
			para('When a model enters Dead State, it retains its other States.'),
			para('Unless specified otherwise, a Dead model cannot regain HP.')
		),
		...stateEntry(
			'Engaged',
			para(
				'During the Movement Step, when in the Active Role, an Engaged activated model may only declare Idle or Walk. However, if it declares Walk, it can only move directly towards the enemy model that is causing the Engaged State.'
			),
			para(
				'If a model is Engaged by more than one model, it must choose one of the enemy models causing the Engaged State when declaring the Walk Action and it must move directly towards that enemy model.'
			),
			para(
				'While Engaged, a model may declare only Melee Attack, Assist (targeting itself) or Dodge. A model ceases to be Engaged when it leaves the Melee Weapon Reach of the enemy model, Disengages with a Dodge, or by rendering the enemy model into the Incapacitated, Petrified, Crouched or Dead State.'
			),
			para(
				'While a model is Engaged, it automatically has LoS to all enemy models that are causing it to be Engaged, but cannot react against models outside of its Awareness.'
			)
		),
		...stateEntry(
			'Fatigued',
			para(
				'A model in this State cannot regain AP during the Upkeep Phase. This state is canceled at the beginning of this model’s next Strategic Phase.'
			)
		),
		...stateEntry(
			'Flying',
			para('While in this State, the model:'),
			bullets([
				'Has doubled Speed.',
				'Has Melee Attack Strike value of 1.',
				'May move over scenery, obstacles and models, or end its Movement above them (unless the scenery is of an infinite height).',
				'Cannot benefit from Cover.',
				'Always has LoS to all models and all models have LoS to the Flying model.',
				'Cannot become Engaged or cause Engaged.',
				'Cannot voluntarily become Crouched.',
				'Cannot be targeted by Melee Attacks, except by models that are also in the Flying State. However, if a model in this State declares a Melee Attack against a model that is not in the Flying State, the attacked model can declare a Melee Attack, targeting the Flying model.'
			]),
			para(
				'The Flying State is automatically canceled if a model in this State becomes Incapacitated, Dead, Immobilized, Petrified or Crouched.'
			),
			para('Attack and Movement distances are measured as if the figure were placed on the field.')
		),
		...stateEntry(
			'Immobilized',
			para(
				'A model in this State cannot perform any Movement, Special Movement or Special Action.'
			),
			para(
				'This State can be canceled with a successful Dodge, which may be performed either with Agility or Toughness. When it declares Dodge, it cannot move or enter/cancel the Crouched State, unless it performs a successful Dodge.'
			)
		),
		...stateEntry(
			'Incapacitated',
			para(
				'When a model’s HP reaches 0, it becomes Incapacitated and immediately enters the Crouched State.'
			),
			para(
				'The model retains all other States. An Incapacitated model cannot receive Activation Points and cannot perform Activations nor Reactions.'
			),
			para(
				'Note: If it had remaining Activation Points at the time when it became Incapacitated, it keeps them until the End Phase of that turn.'
			),
			para(
				'This State is canceled if the model regains at least 1 HP. If a model enters the Incapacitated State due to an effect but has more than 0 HP, the State is canceled during the model’s next Strategic Phase.'
			),
			para('When canceled, the model may voluntarily cancel Crouched.'),
			para(
				'An incapacitated Leader cannot use Stratagems. An already Incapacitated model that would suffer another Wound automatically becomes Dead.'
			),
			para(
				'Unless stated otherwise, it cannot use or benefit from any Skills, Traits, Upgrades, Items, etc., and is ignored for all impacts such as scoring in Quests and Ranged Friendly Fire.'
			),
			para('They are still hit by Attacks, like AoEs or Sweep Attacks.')
		),
		...stateEntry(
			'Panicked',
			para(
				'A Panicked model must perform a Morale roll at the beginning of its every Activation or Reaction.'
			),
			para(
				'If it fails the roll when in its Active Role, it must perform an entire Run Movement towards the nearest open edge of the field. (If the distance from the two or more edges of the field were the same, the player must decide toward which the model will run to.)'
			),
			para(
				'If it starts its turn Engaged it will declare Idle and Dodge. If the Movement of the model in this State would end past the edge of the field, the model is removed from play and counts as a loss. If the model fails the roll in its Reactive Role, it can only declare Dodge towards the edge of the field or Nothing as its Reaction.'
			)
		),
		...stateEntry(
			'Poisoned',
			para(
				'A model in this State must perform a Toughness roll with a -6 modifier in its every Strategic Phase. A failed roll causes the model to suffer a Wound.'
			)
		),
		...stateEntry(
			'Shrouded',
			para('While a model is in this State, it is represented on the field by a Shrouded token.'),
			para(
				'A model in this State cannot be the target of Actions other than Perceive. Dodge does not have a target and is therefore a valid Reaction against Shrouded models.'
			),
			para(
				'The Shrouded State is automatically canceled if the model declares a Normal Action (other than Nothing) or a Special Action. Performing an Attack while in this State reveals the model but grants the Surprise Attack Trait to its Attack.'
			),
			para(
				'The model and profile concealed by the Shrouded token are considered secret information. The player controlling the model is not obliged to disclose the model’s identity or profile to other players as long as the model remains in this State.'
			),
			para(
				'Note: Shrouded models retain all of their Skills, Traits, Size, etc.; however, this information is not publicly disclosed. The model has 360° Line of Sight (LoS).'
			)
		),
		...stateEntry('Slowed', para('A model in this State has halved SPD.')),
		...stateEntry('Weakened', para('A model in this State has halved Toughness, and -1 Stamina.'))
	],
	// The glossary's two columns interleaved mid-word, so it is one definition list, not headings.
	'rb-18': [{ kind: 'terms', items: GLOSSARY }]
};

for (const [id, blocks] of Object.entries(TRANSCRIBED_CHAPTERS)) {
	const entry = [...result, ...result.flatMap((section) => section.children)].find(
		(candidate) => candidate.id === id
	);
	if (!entry) {
		warnings.push(`transcribed chapter not in the index: ${id}`);
		continue;
	}
	entry.blocks = blocks;
}

for (const [id, file] of Object.entries(CATALOG_CHAPTERS)) {
	const entry = [...result, ...result.flatMap((section) => section.children)].find(
		(candidate) => candidate.id === id
	);
	if (!entry) {
		warnings.push(`catalog chapter not in the index: ${id}`);
		continue;
	}
	const catalog = JSON.parse(readFileSync(`src/lib/data/content/units/${file}`, 'utf8'));
	entry.blocks = catalog.flatMap((item) => catalogBlocks(item));
}

for (const entry of [...result, ...result.flatMap((section) => section.children)]) {
	const blocks = entry.blocks;
	for (let i = blocks.length - 1; i >= 0; i--) {
		if (blocks[i].kind === 'p' && isCalloutsOnly(blocks[i].text)) blocks.splice(i, 1);
	}
	for (const prefix of DROPPED_PASSAGES[entry.id] ?? []) {
		const wanted = norm(prefix);
		const at = blocks.findIndex((b) => b.kind === 'p' && norm(b.text).startsWith(wanted));
		if (at < 0) {
			warnings.push(`dropped passage not found in ${entry.id}: "${prefix}"`);
			continue;
		}
		blocks.splice(
			at,
			1,
			...(FIGURES[entry.id] ?? [])
				.filter((f) => !f.after)
				.map((f) => ({ kind: 'figure', src: f.src, caption: f.caption }))
		);
	}
	if (FIGURES[entry.id]) {
		for (const block of blocks) {
			if (block.kind === 'p' && GLUED_CALLOUTS.test(block.text)) {
				block.text = block.text.replace(CALLOUT_RUN, '');
			}
		}
		for (const caption of CAPTION_CHROME[entry.id] ?? []) {
			const at = blocks.findIndex((b) => b.kind === 'p' && b.text.includes(caption));
			if (at < 0) {
				warnings.push(`caption chrome not found in ${entry.id}: "${caption}"`);
				continue;
			}
			const rest = blocks[at].text.replace(caption, '').trim();
			if (rest === '' || isCalloutsOnly(rest)) blocks.splice(at, 1);
			else blocks[at].text = rest;
		}
		for (const [head, tail] of JOINS[entry.id] ?? []) {
			const from = blocks.findIndex((b) => b.kind === 'p' && norm(b.text).endsWith(norm(head)));
			const tailAt = blocks.findIndex(
				(b, i) => i > from && b.kind === 'p' && norm(b.text).startsWith(norm(tail))
			);
			if (from < 0 || tailAt < 0) {
				warnings.push(`join not applicable in ${entry.id}: "${head}" + "${tail}"`);
				continue;
			}
			blocks[from].text = `${blocks[from].text} ${blocks[tailAt].text}`.trim();
			blocks.splice(tailAt, 1);
		}
		for (const prefix of DROPPED_FRAGMENTS[entry.id] ?? []) {
			const at = blocks.findIndex((b) => b.kind === 'p' && norm(b.text).startsWith(norm(prefix)));
			if (at < 0) {
				warnings.push(`fragment not found in ${entry.id}: "${prefix}"`);
				continue;
			}
			// A fragment can be glued onto the front of a real paragraph the column order filed
			// behind it, so only a paragraph left holding nothing but debris is dropped whole.
			const rest = blocks[at].text.slice(prefix.length).trim();
			if (rest === '' || /^\d+$/.test(rest) || isCalloutsOnly(rest)) blocks.splice(at, 1);
			else blocks[at].text = rest;
		}
		for (const dropped of DROPPED_BLOCKS[entry.id] ?? []) {
			const at = blocks.findIndex((b) => b.kind === dropped.kind && b.text === dropped.text);
			if (at < 0) warnings.push(`block not found in ${entry.id}: "${dropped.text}"`);
			else blocks.splice(at, 1);
		}
		entry.blocks = structureCardKey(blocks, new Set(EXTRA_KEYS[entry.id] ?? []));
		for (const fix of PROSE_FIXES[entry.id] ?? []) {
			const at = entry.blocks.findIndex(
				(b) => b.kind === 'p' && norm(b.text).startsWith(norm(fix.cut))
			);
			if (at < 0) {
				warnings.push(`prose fix not found in ${entry.id}: "${fix.cut}"`);
				continue;
			}
			let text = entry.blocks[at].text;
			if (fix.stripStart && text.startsWith(fix.stripStart))
				text = text.slice(fix.stripStart.length);
			if (fix.stripTail && text.endsWith(fix.stripTail))
				text = text.slice(0, -fix.stripTail.length);
			if (fix.stripEnd === 'callouts') text = text.replace(TRAILING_CALLOUT_RUN, '');
			if (fix.replace) text = text.replace(fix.replace[0], fix.replace[1]);
			if (fix.append) text += fix.append;
			entry.blocks[at].text = text.trim();
		}
		for (const [mangled, fixed] of RUN_IN_HEADINGS[entry.id] ?? []) {
			const at = entry.blocks.findIndex((b) => b.kind === 'p' && b.text.startsWith(mangled));
			if (at < 0) {
				warnings.push(`run-in heading not found in ${entry.id}: "${mangled}"`);
				continue;
			}
			const rest = entry.blocks[at].text.slice(mangled.length).trim();
			entry.blocks.splice(
				at,
				1,
				{ kind: 'sub', text: fixed },
				...(rest === '' ? [] : [{ kind: 'p', text: rest }])
			);
		}
		for (const move of MOVES[entry.id] ?? []) {
			const from = entry.blocks.findIndex(
				(b) => b.kind === 'p' && norm(b.text).startsWith(norm(move.text))
			);
			const anchor = entry.blocks.findIndex((b) => b.kind === 'sub' && b.text === move.after);
			if (from < 0 || anchor < 0 || from === anchor + 1) {
				warnings.push(`move not applicable in ${entry.id}: "${move.text}"`);
				continue;
			}
			// Works in both directions: a paragraph stranded below its heading moves up to it,
			// one the column order filed above it moves back down beside it.
			const [moved] = entry.blocks.splice(from, 1);
			const at = entry.blocks.findIndex((b) => b.kind === 'sub' && b.text === move.after);
			entry.blocks.splice(at + 1, 0, moved);
		}
		for (const [label, title, target] of CATEGORY_HEADINGS[entry.id] ?? []) {
			const at = entry.blocks.findIndex((b) => b.kind === 'p' && b.text === label);
			if (at < 0) {
				warnings.push(`category heading not found in ${entry.id}: "${label}"`);
				continue;
			}
			entry.blocks.splice(at, 1);
			const anchor = entry.blocks.findIndex(
				(b) => b.kind === 'p' && norm(b.text).startsWith(norm(target))
			);
			if (anchor < 0) {
				warnings.push(`category heading target not found in ${entry.id}: "${target}"`);
				continue;
			}
			entry.blocks.splice(anchor, 0, { kind: 'sub', text: title });
		}
		for (const transcription of TRANSCRIPTIONS[entry.id] ?? []) {
			const found = transcription.drop
				.map((prefix) =>
					entry.blocks.findIndex((b) => b.kind === 'p' && norm(b.text).startsWith(norm(prefix)))
				)
				.filter((at) => at >= 0);
			if (found.length < transcription.drop.length) {
				warnings.push(
					`transcription incomplete in ${entry.id}: ${transcription.drop.length - found.length} paragraph(s) not found`
				);
			}
			if (found.length === 0) continue;
			const at = Math.min(...found);
			for (const index of found.sort((a, b) => b - a)) entry.blocks.splice(index, 1);
			entry.blocks.splice(at, 0, ...transcription.blocks);
		}
		for (const fig of FIGURES[entry.id] ?? []) {
			if (!fig.after) continue;
			const at = entry.blocks.findIndex((b) => matchesAnchor(b, fig.after));
			if (at < 0) {
				warnings.push(`figure anchor not found in ${entry.id}: "${fig.after}"`);
				continue;
			}
			// A second figure on the same anchor stacks below the first, not above it.
			let below = at;
			while (entry.blocks[below + 1]?.kind === 'figure') below += 1;
			entry.blocks.splice(below + 1, 0, { kind: 'figure', src: fig.src, caption: fig.caption });
		}
	}
}

// Hints, notes and examples read apart from rule text: the book's lead-in word makes the paragraph
// a boxed aside in its own tone, in every entry, not only the reviewed ones.
for (const entry of [...result, ...result.flatMap((section) => section.children)]) {
	entry.blocks = entry.blocks.map((block) => {
		if (block.kind !== 'p') return block;
		const lead = block.text.match(ASIDE_PREFIX);
		return lead ? { kind: 'aside', tone: asideTone(lead[1]), text: block.text } : block;
	});
}

mkdirSync(fileURLToPath(new URL(`../${OUT}`, import.meta.url).href.replace(/[^/]+$/, '')), {
	recursive: true
});
writeFileSync(
	new URL(`../${OUT}`, import.meta.url),
	JSON.stringify({ version: VERSION, sections: result }, null, '\t') + '\n',
	'utf8'
);

const chars = JSON.stringify(result).length;
console.log(
	`${result.length} sections, ${result.reduce((s, x) => s + x.children.length, 0)} subtopics, ${chars} chars -> ${OUT}`
);
for (const section of result) {
	console.log(
		`  ${section.number.padStart(2)} ${section.title.padEnd(28)} ${String(section.blocks.length).padStart(3)} blocks, ${section.children.length} subtopics`
	);
}
if (warnings.length) {
	console.log('warnings:');
	for (const w of warnings) console.log('  ' + w);
}
if (process.argv.includes('--trace')) {
	console.log('cuts that never fired:');
	for (const e of ordered) {
		if (!fired.has(e.index)) {
			console.log(`  p${e.page} index ${located.get(e.index).index} ${e.title}`);
		}
	}
}
