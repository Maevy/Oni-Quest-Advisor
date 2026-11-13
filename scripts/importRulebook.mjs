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
