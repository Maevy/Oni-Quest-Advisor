// Producer dump for the rulebook content pipeline: reads data-import/rulebook.pdf in headless
// Edge (the only working PDF route on this machine) and writes data-import/rulebook-lines.json -
// one entry per visual line with its text, position and font size, which is the structure signal
// the verbatim md transcript deliberately does not carry. scripts/importRulebook.mjs turns the
// dump into the app's content; re-run this dump whenever a new rulebook PDF arrives.
//
// Run: node scripts/dumpRulebookLines.mjs
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const PDF = 'data-import/rulebook.pdf';
const OUT = 'data-import/rulebook-lines.json';
const PORT = 8794;
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

const pdfBytes = readFileSync(new URL(`../${PDF}`, import.meta.url));
const HTML = `<!doctype html><html><body><script src="${CDN}/pdf.min.js"></script></body></html>`;

const server = createServer((req, res) => {
	if (req.url === '/rulebook.pdf') {
		res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdfBytes.length });
		res.end(pdfBytes);
	} else {
		res.writeHead(200, { 'Content-Type': 'text/html' });
		res.end(HTML);
	}
});
await new Promise((resolve) => server.listen(PORT, resolve));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await (await browser.newContext()).newPage();
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => typeof window.pdfjsLib !== 'undefined', { timeout: 30000 });

const pages = await page.evaluate(async (cdn) => {
	const workerCode = await (await fetch(`${cdn}/pdf.worker.min.js`)).text();
	window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(
		new Blob([workerCode], { type: 'text/javascript' })
	);
	const buf = await (await fetch('/rulebook.pdf')).arrayBuffer();
	const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
	const out = [];
	for (let n = 1; n <= doc.numPages; n++) {
		const p = await doc.getPage(n);
		const viewport = p.getViewport({ scale: 1 });
		const tc = await p.getTextContent();
		const lines = [];
		let text = '';
		let x = 0;
		let y = 0;
		let h = 0;
		let w = 0;
		for (const item of tc.items) {
			if (typeof item.str !== 'string') continue;
			// Same line rules as the verbatim transcript: the layer's own line ends, plus a y
			// jump past subscript noise where the layer forgets to flag one.
			if (text !== '' && Math.abs(item.transform[5] - y) > 4) {
				lines.push({ t: text, x: round(x), y: round(y), h: round(h), w: round(w) });
				text = '';
			}
			if (text === '') {
				x = item.transform[4];
				y = item.transform[5];
				h = item.height;
				w = 0;
			}
			text += item.str;
			h = Math.max(h, item.height);
			w += item.width;
			if (item.hasEOL && text.trim() !== '') {
				lines.push({ t: text, x: round(x), y: round(y), h: round(h), w: round(w) });
				text = '';
			}
		}
		if (text.trim() !== '')
			lines.push({ t: text, x: round(x), y: round(y), h: round(h), w: round(w) });
		out.push({ n, w: round(viewport.width), h: round(viewport.height), lines });
	}
	function round(v) {
		return Math.round(v * 10) / 10;
	}
	return out;
}, CDN);

await browser.close();
server.close();

writeFileSync(new URL(`../${OUT}`, import.meta.url), JSON.stringify(pages), 'utf8');
const sizes = new Map();
for (const p of pages) {
	for (const line of p.lines) sizes.set(line.h, (sizes.get(line.h) ?? 0) + 1);
}
console.log(
	`${pages.length} pages, ${pages.reduce((sum, p) => sum + p.lines.length, 0)} lines -> ${OUT}`
);
console.log('font sizes (height: line count):');
for (const [h, count] of [...sizes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
	console.log(`  ${h}: ${count}`);
}
