// Import endpoints take text/csv, JSON {csv, dry_run}, or multipart (file field "file").
export async function csvBody(request: Request, url: URL): Promise<{ csv: string; dryRun: boolean }> {
	const type = request.headers.get('content-type') ?? '';
	let csv = '', dry = url.searchParams.get('dry_run') === 'true';
	if (type.includes('application/json')) {
		const b = await request.json();
		csv = String(b.csv ?? '');
		dry = dry || b.dry_run === true;
	} else if (type.includes('multipart/form-data')) {
		const f = await request.formData();
		const file = f.get('file');
		csv = file instanceof File ? await file.text() : String(f.get('csv') ?? '');
		dry = dry || f.get('dry_run') === 'true';
	} else csv = await request.text();
	return { csv, dryRun: dry };
}
