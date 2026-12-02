// One name per component; mirrors supabase/migrations and the skill's reading.schema.json.
export type MaterialClass =
	| 'ndfeb_magnet' | 'smco_magnet' | 'tantalum' | 'tungsten'
	| 'copper_wire' | 'aluminum' | 'bearing' | 'pcb' | 'other';
export type DocKind = 'coc' | 'mill_cert' | 'letter' | 'declaration' | 'invoice' | 'packing_list' | 'other';
export type Step = 'mined' | 'refined' | 'separated' | 'melted' | 'produced' | 'shipped_from';
export type LotState = 'received' | 'extracted' | 'compliant' | 'needs_evidence' | 'blocked' | 'packed';
export type Outcome = 'compliant' | 'needs_evidence' | 'blocked';
export type Word = 'RELEASE' | 'HOLD' | 'REJECT';
export type FindingResult = 'pass' | 'gap' | 'block' | 'not_applicable';
export type Grade = 'A' | 'B' | 'C' | 'D';
export type ExtractionStatus = 'proposed' | 'confirmed' | 'not_origin' | 'failed';
export type Role = 'admin' | 'quality' | 'buyer' | 'receiver' | 'viewer' | 'demo';

export interface StepStatement { step: Step; country: string | null; place?: string | null }

/** A reading of one document, as the skill defines it. */
export interface Reading {
	filename?: string;
	kind: DocKind;
	origin_country: string | null;
	step_certified?: string | null;
	steps?: StepStatement[];
	upstream_stated: boolean;
	scope: 'lot_specific' | 'blanket';
	clause_named?: string | null;
	hedge_words?: string[];
	signed: boolean;
	dated: string | null;
	confidence: number;
	evidence_span: string | null;
	page?: number | null;
	reason?: string | null;
	confirmed_by_person?: boolean;
	document_text?: string;
	scanned?: boolean;
}

export interface LotFacts {
	lot_id: string;
	part_no: string;
	material_class: MaterialClass | string;
	delivered_on: string;
}

export interface Finding { rule: 'R1' | 'R2' | 'R3'; result: FindingResult; detail: string }

export interface CheckResult {
	lot_id: string;
	ruleset: string;
	word: Word;
	state: Outcome;
	findings: Finding[];
	review: boolean;
	evidence_grade: Grade;
	ask_supplier_for: string[];
	evidence: { filename?: string; origin_country: string | null; evidence_span: string | null; page?: number | null }[];
	notes: string[];
	disclaimer: string;
}
