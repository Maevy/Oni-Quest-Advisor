// Generates static/item-thumbs/<upgrade-id>.png - 48x48 cover-cropped variants of the upgrade
// artwork - for the Chiyo-Bot card's Roster pool boxes. Discord caps an embed thumbnail at 80x80
// but does not upscale a smaller source, so a small file is a small icon and a shorter box.
// Re-run after any producer update that adds or renames upgrade artwork:
//   node scripts/makeItemThumbs.mjs
// Needs the dev server's module graph only (bare vite, no HTTP), and headless Edge for the
// encode - this machine has no image encoder outside a browser canvas.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync } from 'node:fs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\\/g, '/');
const OUT = ROOT + '/static/item-thumbs';
const SIZE = 48;

const { createServer } = await import(
	pathToFileURL(ROOT + '/node_modules/vite/dist/node/index.js')
);
const { chromium } = await import(pathToFileURL(ROOT + '/node_modules/playwright/index.mjs'));

const vite = await createServer({
	root: ROOT,
	configFile: false,
	resolve: { alias: { $lib: ROOT + '/src/lib' } },
	server: { middlewareMode: true },
	appType: 'custom',
	logLevel: 'error'
});

try {
	const { loadArmyUpgrades } = await vite.ssrLoadModule('/src/lib/data/units.ts');
	const upgrades = await loadArmyUpgrades();
	const withIcon = upgrades.filter((upgrade) => upgrade.icon);
	console.log(`${withIcon.length} of ${upgrades.length} upgrades carry artwork`);

	// The dev SSR export is a served path under the project root; read the bytes from disk.
	const jobs = withIcon.map((upgrade) => {
		const file = ROOT + upgrade.icon.replace(/\?.*$/, '');
		const bytes = readFileSync(file);
		return { id: upgrade.id, dataUri: 'data:image/jpeg;base64,' + bytes.toString('base64') };
	});

	mkdirSync(OUT, { recursive: true });
	// Generated directory: drop stale thumbs so a renamed upgrade cannot leave an orphan.
	for (const name of readdirSync(OUT)) {
		if (name.endsWith('.png')) unlinkSync(OUT + '/' + name);
	}

	const browser = await chromium.launch({ channel: 'msedge' });
	const page = await browser.newPage();
	await page.goto('about:blank');
	const encoded = await page.evaluate(
		async ({ jobs, size }) => {
			const out = [];
			for (const job of jobs) {
				const img = new Image();
				img.src = job.dataUri;
				await img.decode();
				const side = Math.min(img.width, img.height);
				const canvas = document.createElement('canvas');
				canvas.width = size;
				canvas.height = size;
				const ctx = canvas.getContext('2d');
				ctx.drawImage(
					img,
					(img.width - side) / 2,
					(img.height - side) / 2,
					side,
					side,
					0,
					0,
					size,
					size
				);
				out.push({ id: job.id, png: canvas.toDataURL('image/png') });
			}
			return out;
		},
		{ jobs, size: SIZE }
	);
	await browser.close();

	for (const { id, png } of encoded) {
		writeFileSync(OUT + '/' + id + '.png', Buffer.from(png.split(',')[1], 'base64'));
	}
	console.log(`wrote ${encoded.length} thumbs to static/item-thumbs/`);
} finally {
	await vite.close();
}
