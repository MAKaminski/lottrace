// Where each rule comes from, with a link a compliance lead can check. One list for the site and the app.
export const CLAUSE_URL = {
	dfars: 'https://www.acquisition.gov/dfars/252.225-7052-restriction-acquisition-certain-magnets-tantalum-and-tungsten.',
	usc: 'https://www.law.cornell.edu/uscode/text/10/4872',
	eo: 'https://www.whitehouse.gov/presidential-actions/2026/07/securing-americas-defense-supply-chains-and-ensuring-domestic-acquisition-of-critical-materials/'
} as const;

export const RULE_SOURCE: Record<string, { label: string; url: string | null }> = {
	R1: { label: 'DFARS 252.225-7052', url: CLAUSE_URL.dfars },
	R2: { label: 'Lottrace evidence standard', url: null },
	R3: { label: 'DFARS 252.225-7052, from 2027-01-01', url: CLAUSE_URL.dfars },
	EO14415: { label: 'Executive Order 14415', url: CLAUSE_URL.eo }
};
