// PDF -> text with page numbers: a rule step, pure JS (unpdf / pdf.js). No model.
import { extractText, getDocumentProxy } from 'unpdf';
import type { PageText } from '$lib/domain/extract';

export const SCANNED_BELOW = 40; // characters on a page

export async function pdfPages(bytes: Uint8Array): Promise<{ pages: PageText[]; scanned: boolean }> {
	const pdf = await getDocumentProxy(new Uint8Array(bytes));
	const { text } = await extractText(pdf, { mergePages: false });
	const pages = (text as string[]).map((t, i) => ({ page: i + 1, text: t }));
	const scanned = pages.length === 0 || pages.some((p) => p.text.replace(/\s/g, '').length < SCANNED_BELOW);
	return { pages, scanned };
}
