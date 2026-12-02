// AGENT lane: the two judgment steps (AI.origin.extract, AI.request.draft). Claude Haiku 5.5 at low
// effort, from server routes only. Everything before and after the call is rule code; model output
// never sets a lot's state (guardReading + rules do).
import Anthropic from '@anthropic-ai/sdk';
import { ModelReading, PROMPT_VERSION, type ModelReadingT, type PageText } from '../domain/extract';
import { z } from 'zod';

export const MODEL = 'claude-haiku-5-5';
export const DRAFT_PROMPT_VERSION = 'draft-2026-12-01.1';
const TIMEOUT_MS = 20_000;
const BACKOFF_MS = [2_000, 8_000]; // two retries, then the caller pauses the lot

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 0 }));

export class AgentPaused extends Error {
	constructor(public cause: unknown) { super('The agent is paused: the model did not answer after two retries.'); }
}

async function withRetries<T>(fn: () => Promise<T>, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
	let last: unknown;
	for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
		try {
			return await fn();
		} catch (e) {
			last = e;
			const retryable = e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError || (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500);
			if (!retryable || attempt === BACKOFF_MS.length) break;
			await sleep(BACKOFF_MS[attempt]);
		}
	}
	throw new AgentPaused(last);
}

// JSON schema the model must fill (mirrors skills/lottrace-origin-check/reading.schema.json).
const nullable = (t: string) => ({ type: [t, 'null'] });
const READING_SCHEMA = {
	type: 'object',
	additionalProperties: false,
	required: ['kind', 'origin_country', 'step_certified', 'upstream_stated', 'scope', 'clause_named', 'hedge_words', 'signed', 'dated', 'confidence', 'evidence_span', 'page', 'reason', 'steps'],
	properties: {
		kind: { type: 'string', enum: ['coc', 'mill_cert', 'letter', 'declaration', 'invoice', 'packing_list', 'other'] },
		origin_country: nullable('string'),
		step_certified: nullable('string'),
		upstream_stated: { type: 'boolean' },
		scope: { type: 'string', enum: ['lot_specific', 'blanket'] },
		clause_named: nullable('string'),
		hedge_words: { type: 'array', items: { type: 'string' } },
		signed: { type: 'boolean' },
		dated: nullable('string'),
		confidence: { type: 'number' },
		evidence_span: nullable('string'),
		page: nullable('integer'),
		reason: nullable('string'),
		steps: {
			type: 'array',
			items: {
				type: 'object', additionalProperties: false, required: ['step', 'country', 'place'],
				properties: { step: { type: 'string', enum: ['mined', 'refined', 'separated', 'melted', 'produced', 'shipped_from'] }, country: nullable('string'), place: nullable('string') }
			}
		}
	}
} as const;

// Stable, versioned system prompt (cached prefix). No dates or ids in here.
const EXTRACT_SYSTEM = `You read one supplier document for a small US defense manufacturer and fill in a reading of its origin statement. You do not decide whether the lot is acceptable; fixed rules do that afterwards.

Rules for the reading:
1. Quote or nothing. origin_country (ISO 3166-1 alpha-2) is the country where the document says these goods were made: a "country of origin" line, or a sentence saying where they were manufactured, produced, machined, sintered, fabricated and assembled, or melted and drawn. Set it only if you can copy that sentence word for word into evidence_span (the whole sentence, exactly as printed). If the sentence also names a country for an earlier step (for example billet melted elsewhere), origin_country is still the country where these goods were made, and the earlier step goes in steps. If no sentence states it, origin_country and evidence_span are null.
2. Never infer. A supplier's address, letterhead, phone prefix, brand, or a "Made in" you remember from elsewhere is not an origin statement.
3. Invoices, packing lists and all other shipping or customs paperwork (bill of lading, delivery note, shipping advice, dispatch note, customs declaration) never count. Set kind to invoice for billing documents and packing_list for every other shipping or customs document, origin_country to null, evidence_span to null, reason to "not origin proof". A customs country of origin is not where metal was melted or mined.
4. scope is lot_specific only if the document names the lot number or the part number you are given; a letter about "our products" is blanket.
5. upstream_stated is true only if the document names the country for each of mined, refined, separated, melted and produced, in so many words. "Sintered in X" alone is false.
6. hedge_words: list any of considered, regarded as, believed, to the best of our knowledge, mainly, typically, generally, may, should, expected, intended that appear in the document's origin or compliance statements.
7. If a second country appears in the same passage for something other than a step of these goods (for example a component or sub-material sourced elsewhere), lower confidence below 0.8 and say why in reason. A country named for an earlier step of the same material (melted, refined, mined) is not a conflict: record it in steps and keep confidence high.
8. signed is true if a named role or person signs. dated is the document date as YYYY-MM-DD, or null.
9. steps: one entry per production step the document states (mined, refined, separated, melted, produced, shipped_from) with its country code, and place only if the document names the town or plant for that step. Never add a step the document does not state.
10. Hedged or blanket statements still count: a sentence such as "products are mainly made at our plant in <country>" or "to the best of our knowledge, melted in <country>" sets origin_country to that country, quoted in evidence_span; hedge_words and scope record the weakness, and the rules (not you) decide what it is worth.
11. page is the 1-based page holding evidence_span. confidence is 0 to 1: how sure you are that the reading matches the document.
Return only the JSON object.`;

const DRAFT_SYSTEM = `You draft a short, plain request from a manufacturer's receiving quality team to a supplier. Name the lot number, the part number and the purchase order. Ask only for the missing facts you are given, nothing else. Do not threaten, do not mention regulations by number unless given, do not include any email address, phone number, or name you were not given. Sign off as the team name given. Return JSON: {"asks_for": one line listing the missing facts, "body": the message text}.`;

export interface ExtractInput {
	pages: PageText[];
	candidates: { lot_id: string; part_no: string }[];
	scannedPdf?: Uint8Array; // only when the PDF has no text layer
}

export async function extractReading(input: ExtractInput): Promise<{ reading: ModelReadingT; usage: Anthropic.Usage; ms: number }> {
	const lotList = input.candidates.map((c) => `- lot ${c.lot_id} (also written as ${c.lot_id.split('-').pop()}), part ${c.part_no}`).join('\n') || '- none given';
	const userContent: Anthropic.ContentBlockParam[] = [];
	if (input.scannedPdf) {
		userContent.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(input.scannedPdf).toString('base64') } });
		userContent.push({ type: 'text', text: `This PDF has no text layer; read the page images.\nCandidate lots and parts:\n${lotList}` });
	} else {
		const text = input.pages.map((p) => `<page number="${p.page}">\n${p.text}\n</page>`).join('\n');
		userContent.push({ type: 'text', text: `<document>\n${text}\n</document>\nCandidate lots and parts:\n${lotList}` });
	}
	const t0 = Date.now();
	const res = await withRetries(() =>
		anthropic().messages.create({
			model: MODEL,
			max_tokens: 4000,
			system: [{ type: 'text', text: EXTRACT_SYSTEM, cache_control: { type: 'ephemeral' } }],
			output_config: { effort: 'low', format: { type: 'json_schema', schema: READING_SCHEMA } },
			messages: [{ role: 'user', content: userContent }]
		} as Anthropic.MessageCreateParamsNonStreaming)
	);
	if (res.stop_reason === 'refusal') throw new Error('The model declined to read this document.');
	const text = res.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text ?? '';
	const reading = ModelReading.parse(JSON.parse(text));
	return { reading, usage: res.usage, ms: Date.now() - t0 };
}

const Draft = z.object({ asks_for: z.string().min(1), body: z.string().min(1) });
const DRAFT_SCHEMA = { type: 'object', additionalProperties: false, required: ['asks_for', 'body'], properties: { asks_for: { type: 'string' }, body: { type: 'string' } } } as const;

export interface DraftInput {
	lot_id: string; part_no: string; po_number: string; supplier: string; contact_email: string | null;
	missing: string[]; // exactly the facts the failing findings need
	evidence: { filename?: string; span: string | null }[];
	team: string;
}

export async function draftRequest(input: DraftInput): Promise<{ asks_for: string; body: string; usage: Anthropic.Usage }> {
	const facts = [
		`Supplier: ${input.supplier}`,
		`Lot: ${input.lot_id.split('-').pop()} (our id ${input.lot_id})`,
		`Part: ${input.part_no}`,
		`Purchase order: ${input.po_number}`,
		`Missing facts (ask for these and nothing else):\n${input.missing.map((m) => `- ${m}`).join('\n')}`,
		`What we have on file:\n${input.evidence.map((e) => `- ${e.filename ?? 'document'}: ${e.span ? `"${e.span}"` : 'no origin statement'}`).join('\n') || '- nothing'}`,
		`Team name to sign with: ${input.team}`
	].join('\n');
	const res = await withRetries(() =>
		anthropic().messages.create({
			model: MODEL,
			max_tokens: 2000,
			system: [{ type: 'text', text: DRAFT_SYSTEM, cache_control: { type: 'ephemeral' } }],
			output_config: { effort: 'low', format: { type: 'json_schema', schema: DRAFT_SCHEMA } },
			messages: [{ role: 'user', content: facts }]
		} as Anthropic.MessageCreateParamsNonStreaming)
	);
	if (res.stop_reason === 'refusal') throw new Error('The model declined to draft this request.');
	const d = Draft.parse(JSON.parse(res.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text ?? '{}'));
	return { ...guardDraft(d, input), usage: res.usage };
}

/** Rule step after the draft: strip any email address unless it is the supplier's own contact. */
export function guardDraft(d: { asks_for: string; body: string }, input: Pick<DraftInput, 'contact_email'>) {
	const strip = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, (m) => (input.contact_email && m.toLowerCase() === input.contact_email.toLowerCase() ? m : '[email removed]'));
	return { asks_for: strip(d.asks_for), body: strip(d.body) };
}

export { PROMPT_VERSION };
