// @ts-nocheck — standalone Playwright tool, run with node (uses the preinstalled global playwright).
// node scripts/record-videos.cjs [baseUrl] — records the demo walkthrough clips with Playwright.
// Output: static/videos/<clip>.webm (raw) + <clip>.vtt captions. scripts/encode-videos.sh turns them into mp4 + posters.
// Drives the read-only demo workspace, so nothing is written.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = (process.argv[2] || 'http://localhost:5173').replace(/\/$/, '');
const OUT = path.join(__dirname, '..', 'static', 'videos');
const RAW = path.join(OUT, 'raw');
fs.mkdirSync(RAW, { recursive: true });
const SIZE = { width: 1280, height: 800 };
// Narration (scripts/narrate.py): each caption stays up for its spoken line plus a short pause.
const NARRATION = fs.existsSync(path.join(OUT, 'narration.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'narration.json'), 'utf8')) : {};
const PAUSE = 450;

const OVERLAY = () => {
	const style = document.createElement('style');
	style.textContent = `#lt-cap{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:980px;width:calc(100% - 80px);background:rgba(23,20,26,.94);color:#fff;font:600 21px/1.4 'IBM Plex Sans',system-ui,sans-serif;padding:14px 22px;border-radius:12px;border-left:5px solid #ef7fb6;z-index:2147483647;box-shadow:0 8px 30px rgba(0,0,0,.45);transition:opacity .25s}
	#lt-cur{position:fixed;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(239,127,182,.55);border:2px solid #fff;pointer-events:none;z-index:2147483647;transition:transform .12s}`;
	const add = () => {
		document.head.appendChild(style);
		const c = document.createElement('div'); c.id = 'lt-cap'; c.style.opacity = '0'; document.body.appendChild(c);
		const k = document.createElement('div'); k.id = 'lt-cur'; k.style.left = '-50px'; document.body.appendChild(k);
		document.addEventListener('mousemove', (e) => { k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; }, true);
		document.addEventListener('mousedown', () => (k.style.transform = 'scale(.7)'), true);
		document.addEventListener('mouseup', () => (k.style.transform = 'scale(1)'), true);
	};
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
	window.__cap = (t) => { const c = document.getElementById('lt-cap'); if (!c) return; if (!t) { c.style.opacity = '0'; return; } c.textContent = t; c.style.opacity = '1'; };
};

function vtt(cues) {
	const ts = (ms) => { const s = ms / 1000; const h = String(Math.floor(s / 3600)).padStart(2, '0'); const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0'); return `${h}:${m}:${(s % 60).toFixed(3).padStart(6, '0')}`; };
	return 'WEBVTT\n\n' + cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}

async function clip(browser, name, fn) {
	const ctx = await browser.newContext({ viewport: SIZE, recordVideo: { dir: RAW, size: SIZE } });
	await ctx.addInitScript(OVERLAY);
	const page = await ctx.newPage();
	const t0 = Date.now();
	const cues = [];
	let open = null;
	const h = {
		page,
		async cap(text, ms = 3200) {
			if (text && NARRATION[text]) ms = Math.max(ms, Math.round(NARRATION[text].sec * 1000) + PAUSE);
			else if (text) console.error(`no narration for: ${text}`);
			const now = Date.now() - t0;
			if (open) { open.end = now; cues.push(open); }
			open = text ? { start: now, end: now, text } : null;
			await page.evaluate((t) => window.__cap && window.__cap(t), text).catch(() => {});
			await page.waitForTimeout(ms);
		},
		async go(url) { await page.goto(BASE + url, { waitUntil: 'networkidle' }); await page.waitForTimeout(500); if (open) await page.evaluate((t) => window.__cap(t), open.text).catch(() => {}); },
		async point(selector) { const el = page.locator(selector).first(); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); if (b) await page.mouse.move(b.x + Math.min(b.width / 2, 120), b.y + b.height / 2, { steps: 25 }); await page.waitForTimeout(400); return el; },
		async click(selector) { const el = await h.point(selector); await el.click(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(600); if (open) await page.evaluate((t) => window.__cap(t), open.text).catch(() => {}); },
		async scroll(y) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), y); await page.waitForTimeout(900); }
	};
	// Sign into the read-only demo first, off camera time is trimmed at encode.
	await page.goto(BASE + '/demo', { waitUntil: 'networkidle' });
	const trim = Date.now() - t0;
	await fn(h);
	await h.cap(null, 1800); // tail so the last spoken line is never cut
	await ctx.close();
	const video = await page.video().path();
	fs.renameSync(video, path.join(RAW, `${name}.webm`));
	fs.writeFileSync(path.join(OUT, `${name}.vtt`), vtt(cues.map((c) => ({ ...c, start: Math.max(0, c.start - trim), end: Math.max(0, c.end - trim) }))));
	fs.writeFileSync(path.join(RAW, `${name}.trim`), String(trim / 1000));
	console.error(`recorded ${name} (${((Date.now() - t0 - trim) / 1000).toFixed(1)} s)`);
}

const CLIPS = {
	intro: async (h) => {
		await h.go('/');
		await h.cap('Lottrace tells small defense suppliers, lot by lot, which parts they can prove are clear to ship.', 4200);
		await h.scroll(560);
		await h.cap('The agent reads supplier paperwork. Fixed rules make the call. A person approves anything uncertain.', 4200);
		await h.scroll(0);
		await h.point('a.btn.p');
		await h.cap('Everything below is the live demo: 8 sample lots, 9 supplier documents. Read-only, no account.', 3800);
	},
	'lot-to-word': async (h) => {
		await h.go('/lots');
		await h.cap('Every lot you imported, one row each. The status comes from fixed rules, never from the model.', 4200);
		await h.point('a[href="/lots/LOT-2611-0143"]');
		await h.cap('Lot 0143: NdFeB magnets from Penang. Needs evidence. Why?', 2800);
		await h.click('a[href="/lots/LOT-2611-0143"]');
		await h.cap('R1 and R2 pass. R3 has a gap: from 2027-01-01, magnet origin must be stated back to the mine.', 4600);
		await h.point('blockquote.q');
		await h.cap('The exact sentence the decision rests on, quoted from the supplier certificate, with file and page.', 4200);
		await h.click('a[href^="/documents/DOC-"]');
		await h.cap('The quote is found word for word in the PDF, or the reading is rejected. Nothing is inferred from an address.', 4600);
	},
	'review-and-request': async (h) => {
		await h.go('/review');
		await h.cap('Two readings the agent was unsure of: hedged wording like "to the best of our knowledge".', 4200);
		await h.point('mark, .hl');
		await h.cap('You see the page with the quote highlighted, then accept, correct, or mark it not origin proof.', 4400);
		await h.go('/requests');
		await h.cap('For every gap the agent drafts a request that asks for exactly the missing fact. Nothing else.', 4400);
		await h.point('.paper, .body');
		await h.cap('You approve it and send it from your own email. The supplier answers through a one-time upload link.', 4600);
	},
	dock: async (h) => {
		await h.go('/receive');
		await h.cap('At the dock, the receiver scans a lot and sees one word.', 2600);
		for (const [lot, text] of [
			['0156', 'RELEASE: a mill report names this lot and states the USA. Goes to stock.'],
			['0143', 'HOLD: upstream origin not stated. Quarantine shelf until the supplier answers.'],
			['0151', 'REJECT: the stated origin is China, a covered country. Not for a defense order.']
		]) {
			await h.point('#scan');
			await h.page.fill('#scan', '');
			await h.page.type('#scan', lot, { delay: 120 });
			await h.page.keyboard.press('Enter');
			await h.page.waitForTimeout(1800);
			await h.cap(text, 3600);
		}
	},
	'trace-and-pack': async (h) => {
		await h.go('/orders/4471/trace');
		await h.cap('Trace an order: every place a document names, joined to your dock. Not shipping routes.', 4400);
		await h.cap('Amber means a rule still has a gap. A dashed "?" means nobody has told you yet. Nothing is guessed.', 4600);
		await h.go('/builds/B-0412');
		await h.cap('A finished build carries the worst word of its lots: HOLD, because 2 of 6 lots are on hold.', 4400);
		await h.go('/packs/4471');
		await h.cap('Compliant lots go into the evidence pack: origin, quoted sentence, source file and page, rules run.', 4600);
		await h.point('a[href*="/api/packs/preview"]');
		await h.cap('Download the PDF and spreadsheet for your customer or auditor. Not a legal determination.', 3800);
	}
};

(async () => {
	const only = process.argv[3];
	const browser = await chromium.launch();
	for (const [name, fn] of Object.entries(CLIPS)) if (!only || only === name) await clip(browser, name, fn);
	await browser.close();
})();
