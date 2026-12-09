// Derives the app's logo asset from the maintainer's original, in either form: the dithered
// print PNG (RGB, tRNS-transparent black ground) or the clean RGBA export with true alpha and
// opaque white fills. Default: composite on white — rebuilding the intended anti-aliased print
// raster — then invert: alpha = 255 - luminance, colour white, i.e. white line art on true alpha
// (white fills go transparent, black ink goes white). `--as-is` keeps the RGBA export exactly as
// drawn instead: black ink on its opaque white fills, transparency only around the mark — the
// decal look. Either way the output is re-encoded with per-row adaptive PNG filters, which is
// where the size win comes from. An optional box-blur radius softens a dithered source's
// snakeskin fill, which aliases into speckle at phone render widths; a clean source needs none.
// `--webp[=quality]` (default 0.92) re-encodes the result through headless Edge's canvas — the
// only image encoder on this machine — because as-is RGBA carries entropy in all four channels
// and PNG cannot shrink it; WebP can, alpha included. The output extension becomes .webp.
// Run: node scripts/processLogo.mjs <original.png> <out.png> [blurRadius] [--as-is] [--webp[=q]]
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, deflateSync } from 'node:zlib';

const argv = process.argv.slice(2);
const asIs = argv.includes('--as-is');
const webpArg = argv.find((a) => a.startsWith('--webp'));
const webpQuality = webpArg === undefined ? null : Number(webpArg.split('=')[1] || 0.92);
const [input, output, radiusArg] = argv.filter((a) => !a.startsWith('--'));
if (!input || !output) {
	console.error(
		'usage: node scripts/processLogo.mjs <original.png> <out.png> [blurRadius] [--as-is] [--webp[=q]]'
	);
	process.exit(1);
}
const radius = Number(radiusArg || 0);

const src = readFileSync(input);
let off = 8;
let width = 0;
let height = 0;
let colorType = 0;
const idat = [];
while (off < src.length) {
	const len = src.readUInt32BE(off);
	const type = src.toString('ascii', off + 4, off + 8);
	const data = src.subarray(off + 8, off + 8 + len);
	if (type === 'IHDR') {
		width = data.readUInt32BE(0);
		height = data.readUInt32BE(4);
		colorType = data[9];
		if (data[8] !== 8 || data[12] !== 0) throw new Error('expected 8-bit non-interlaced');
	}
	if (type === 'IDAT') idat.push(data);
	off += 12 + len;
}
if (colorType !== 2 && colorType !== 6) {
	throw new Error(`expected RGB or RGBA original, got color type ${colorType}`);
}

const bpp = colorType === 6 ? 4 : 3;
const stride = width * bpp;
const raw = inflateSync(Buffer.concat(idat));
const px = Buffer.alloc(height * stride);
const paeth = (a, b, c) => {
	const p = a + b - c;
	const pa = Math.abs(p - a);
	const pb = Math.abs(p - b);
	const pc = Math.abs(p - c);
	return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};
for (let y = 0; y < height; y++) {
	const filter = raw[y * (stride + 1)];
	const row = y * stride;
	for (let x = 0; x < stride; x++) {
		const v = raw[y * (stride + 1) + 1 + x];
		const a = x >= bpp ? px[row + x - bpp] : 0;
		const b = y > 0 ? px[row - stride + x] : 0;
		const c = x >= bpp && y > 0 ? px[row - stride + x - bpp] : 0;
		let recon;
		switch (filter) {
			case 0:
				recon = v;
				break;
			case 1:
				recon = v + a;
				break;
			case 2:
				recon = v + b;
				break;
			case 3:
				recon = v + ((a + b) >> 1);
				break;
			case 4:
				recon = v + paeth(a, b, c);
				break;
			default:
				throw new Error(`unknown filter ${filter}`);
		}
		px[row + x] = recon & 255;
	}
}

// --as-is keeps the RGBA export exactly as drawn (the decal look); there is no ground to
// rebuild. Otherwise composite on white, then invert to white-on-alpha: in the tRNS print pure
// black is the ground (paper) and every other value is ink; in the RGBA export the source alpha
// carries the coverage. The white composite restores the print's anti-aliased edges either way.
const rgba = Buffer.alloc(height * width * 4);
if (asIs) {
	if (bpp !== 4) throw new Error('--as-is needs the RGBA export (color type 6)');
	px.copy(rgba);
} else {
	for (let i = 0, o = 0; i < px.length; i += bpp, o += 4) {
		let lum = Math.round((px[i] + px[i + 1] + px[i + 2]) / 3);
		if (bpp === 3) {
			if (px[i] === 0 && px[i + 1] === 0 && px[i + 2] === 0) lum = 255;
		} else {
			const a = px[i + 3];
			lum = Math.round((lum * a + 255 * (255 - a)) / 255);
		}
		rgba[o] = 255;
		rgba[o + 1] = 255;
		rgba[o + 2] = 255;
		rgba[o + 3] = 255 - lum;
	}
}

if (radius > 0) {
	const alpha = Buffer.alloc(width * height);
	for (let i = 0, o = 3; i < alpha.length; i++, o += 4) alpha[i] = rgba[o];
	const tmp = Buffer.alloc(width * height);
	const win = 2 * radius + 1;
	for (let y = 0; y < height; y++) {
		let sum = 0;
		for (let x = -radius; x <= radius; x++)
			sum += alpha[y * width + Math.min(width - 1, Math.max(0, x))];
		for (let x = 0; x < width; x++) {
			tmp[y * width + x] = Math.round(sum / win);
			const add = Math.min(width - 1, x + radius + 1);
			const sub = Math.max(0, x - radius);
			sum += alpha[y * width + add] - alpha[y * width + sub];
		}
	}
	for (let x = 0; x < width; x++) {
		let sum = 0;
		for (let y = -radius; y <= radius; y++)
			sum += tmp[Math.min(height - 1, Math.max(0, y)) * width + x];
		for (let y = 0; y < height; y++) {
			alpha[y * width + x] = Math.round(sum / win);
			const add = Math.min(height - 1, y + radius + 1);
			const sub = Math.max(0, y - radius);
			sum += tmp[add * width + x] - tmp[sub * width + x];
		}
	}
	for (let i = 0, o = 3; i < alpha.length; i++, o += 4) rgba[o] = alpha[i];
}

const crcTable = [...Array(256)].map((_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	return c >>> 0;
});
const crc32 = (buf) => {
	let c = 0xffffffff;
	for (const byte of buf) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
	const head = Buffer.alloc(8);
	head.writeUInt32BE(data.length, 0);
	head.write(type, 4, 'ascii');
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
	return Buffer.concat([head, data, crc]);
};

// Per-row filter choice (smallest absolute sum) keeps the noisy alpha region compressible.
const outStride = width * 4;
const filtered = Buffer.alloc(height * (outStride + 1));
const prior = Buffer.alloc(outStride);
const cand = [
	Buffer.alloc(outStride),
	Buffer.alloc(outStride),
	Buffer.alloc(outStride),
	Buffer.alloc(outStride),
	Buffer.alloc(outStride)
];
for (let y = 0; y < height; y++) {
	const row = rgba.subarray(y * outStride, (y + 1) * outStride);
	let best = 0;
	let bestSum = Infinity;
	for (let f = 0; f < 5; f++) {
		let sum = 0;
		for (let x = 0; x < outStride; x++) {
			const a = x >= 4 ? row[x - 4] : 0;
			const b = prior[x];
			const c = x >= 4 ? prior[x - 4] : 0;
			let v;
			switch (f) {
				case 0:
					v = row[x];
					break;
				case 1:
					v = row[x] - a;
					break;
				case 2:
					v = row[x] - b;
					break;
				case 3:
					v = row[x] - ((a + b) >> 1);
					break;
				default:
					v = row[x] - paeth(a, b, c);
			}
			v &= 255;
			cand[f][x] = v;
			sum += v < 128 ? v : 256 - v;
		}
		if (sum < bestSum) {
			bestSum = sum;
			best = f;
		}
	}
	filtered[y * (outStride + 1)] = best;
	cand[best].copy(filtered, y * (outStride + 1) + 1);
	row.copy(prior);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
	chunk('IHDR', ihdr),
	chunk('IDAT', deflateSync(filtered, { level: 9 })),
	chunk('IEND', Buffer.alloc(0))
]);
if (webpQuality === null) {
	writeFileSync(output, png);
	console.log(`${width}x${height} RGBA written to ${output} (${png.length} bytes)`);
} else {
	// Same canvas route as scripts/importRulebookImages.mjs: no image encoder exists on this
	// machine outside a browser, and WebP shrinks the as-is RGBA that PNG cannot.
	const { chromium } = await import('playwright');
	const browser = await chromium.launch({ channel: 'msedge' });
	const page = await (await browser.newContext()).newPage();
	await page.goto('about:blank');
	const base64 = await page.evaluate(
		async ({ data, quality }) => {
			const image = await new Promise((resolve, reject) => {
				const img = new Image();
				img.onload = () => resolve(img);
				img.onerror = () => reject(new Error('decode failed'));
				img.src = `data:image/png;base64,${data}`;
			});
			const canvas = document.createElement('canvas');
			canvas.width = image.width;
			canvas.height = image.height;
			canvas.getContext('2d').drawImage(image, 0, 0);
			const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
			const bytes = new Uint8Array(await blob.arrayBuffer());
			let binary = '';
			for (let i = 0; i < bytes.length; i += 0x8000) {
				binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
			}
			return btoa(binary);
		},
		{ data: png.toString('base64'), quality: webpQuality }
	);
	await browser.close();
	const webp = Buffer.from(base64, 'base64');
	const target = output.replace(/\.png$/i, '.webp');
	writeFileSync(target, webp);
	console.log(
		`${width}x${height} WebP q${webpQuality} written to ${target} (${webp.length} bytes)`
	);
}
