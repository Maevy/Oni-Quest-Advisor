// Copies the rulebook's figure screenshots from an inbox directory into static/rulebook/, the
// folder the app serves them from (docs/technical-spec/07-rulebook-content.md). The inbox is where
// the book's diagrams arrive as screenshots, so its names and sizes are arbitrary: anything above
// the ceiling is downscaled and re-encoded in headless Edge (this machine has no image encoder
// outside a browser canvas), everything else is copied byte-identical so a good screenshot loses
// nothing to a round trip.
//
// Run: node scripts/importRulebookImages.mjs <inbox-dir>
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const MAX_EDGE = 1600; // a screenshot wider or taller than this is downscaled to it
const MAX_BYTES = 400_000; // above this a file is re-encoded even when its edges are small enough
const QUALITY = 0.9;
const KINDS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

// Reviewed output names, keyed by the inbox stem lowercased: the inbox's casing is whatever the
// screenshot ended up as, but static/ ships to a case-sensitive filesystem, so the served name of
// each figure is decided here.
const RENAMES = {
	datacardback: 'datacard-back',
	seconddatacardfront: 'datacard-2-front',
	seconddatacardback: 'datacard-2-back'
};

const inbox = process.argv[2];
if (!inbox) {
	console.error('usage: node scripts/importRulebookImages.mjs <inbox-dir>');
	process.exit(1);
}

const kebab = (stem) =>
	RENAMES[stem.toLowerCase()] ?? stem.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const mimeOf = (ext) =>
	ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

const files = readdirSync(inbox)
	.filter((name) => KINDS.has(extname(name).toLowerCase()))
	.sort();
if (files.length === 0) console.error(`no images in ${inbox}`);

const browser = await chromium.launch({ channel: 'msedge' });
const page = await (await browser.newContext()).newPage();
await page.goto('about:blank');

/** Draws the image at min(1, maxEdge / longest edge) and returns its bytes, or null when native. */
const encode = (source, mime, force) =>
	page.evaluate(
		async ({ data, mime, maxEdge, quality, force }) => {
			const image = await new Promise((resolve, reject) => {
				const img = new Image();
				img.onload = () => resolve(img);
				img.onerror = () => reject(new Error('decode failed'));
				img.src = `data:${mime};base64,${data}`;
			});
			const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
			if (scale === 1 && !force) return null;
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(image.width * scale);
			canvas.height = Math.round(image.height * scale);
			canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
			const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
			const bytes = new Uint8Array(await blob.arrayBuffer());
			let binary = '';
			for (let i = 0; i < bytes.length; i += 0x8000) {
				binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
			}
			return { width: canvas.width, height: canvas.height, base64: btoa(binary) };
		},
		{ data: source.toString('base64'), mime, maxEdge: MAX_EDGE, quality: QUALITY, force }
	);

mkdirSync(new URL('../static/rulebook/', import.meta.url), { recursive: true });

const rows = [];
for (const name of files) {
	const source = readFileSync(join(inbox, name));
	const ext = extname(name).toLowerCase();
	const stem = kebab(name.slice(0, -ext.length));

	let encoded = await encode(source, mimeOf(ext), false);
	let how = 'copied';
	if (encoded === null && source.length > MAX_BYTES) {
		encoded = await encode(source, mimeOf(ext), true);
		how = 're-encoded';
	} else if (encoded !== null) {
		how = 'downscaled';
	}
	// A lossy re-encode of a PNG would smear its line art, so PNGs keep their format.
	const outExt = encoded === null ? ext : ext === '.png' ? '.png' : '.jpg';
	const out = encoded === null ? source : Buffer.from(encoded.base64, 'base64');
	writeFileSync(new URL(`../static/rulebook/${stem}${outExt}`, import.meta.url), out);
	rows.push([
		`${stem}${outExt}`,
		encoded === null ? 'native' : `${encoded.width}x${encoded.height}`,
		source.length,
		out.length,
		how
	]);
}

await browser.close();
console.log(`${rows.length} figures -> static/rulebook/`);
for (const [file, dims, before, after, how] of rows) {
	console.log(
		`  ${file.padEnd(28)} ${String(dims).padEnd(11)} ${(before / 1024).toFixed(0).padStart(5)} KB -> ${(after / 1024).toFixed(0).padStart(4)} KB  ${how}`
	);
}
