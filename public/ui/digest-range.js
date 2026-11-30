// One label for a consecutive run of quiet days: "No activity · 25–30 Nov".
// Dates arrive as `YYYY-MM-DD`; a run keeps one line instead of a wall of dates.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function quietRunLabel(dates, base = "No activity") {
	const list = dates.filter((date) => typeof date === "string" && date).sort();
	if (list.length < 2) return base;
	const first = ISO.exec(list[0]);
	const last = ISO.exec(list.at(-1));
	if (!first || !last) return `${base} · ${list[0]} – ${list.at(-1)}`;
	const monthA = MONTHS[Number(first[2]) - 1] ?? first[2];
	const monthB = MONTHS[Number(last[2]) - 1] ?? last[2];
	if (first[1] === last[1] && first[2] === last[2]) {
		return `${base} · ${Number(first[3])}–${Number(last[3])} ${monthA}`;
	}
	return `${base} · ${Number(first[3])} ${monthA} – ${Number(last[3])} ${monthB}`;
}
