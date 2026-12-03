// A drafted request body may start with "Subject: …" on its own line. Split it out for display and mail.
export function splitSubject(body: string, lotId: string): { subject: string; text: string } {
	const m = body.match(/^Subject:\s*(.+)\r?\n\r?\n([\s\S]*)$/);
	return m ? { subject: m[1].trim(), text: m[2] } : { subject: `Origin evidence for lot ${lotId.split('-').pop()}`, text: body };
}
