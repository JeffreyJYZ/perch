// One label for a quiet digest window: "No activity · 9–15 Dec".
// Dates arrive as `YYYY-MM-DD`; the window is named from every day the dialog
// describes, so it always contains the day on screen.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const monthOf = (month) => MONTHS[Number(month) - 1] ?? month;

function dayLabel(date) {
	const parts = ISO.exec(date);
	return parts ? `${Number(parts[3])} ${monthOf(parts[2])}` : date;
}

/** The span a line names. One day names itself; two or more name their range. */
export function dateWindow(dates) {
	const list = dates.filter((date) => typeof date === "string" && date).sort();
	if (!list.length) return undefined;
	if (list.length === 1) return dayLabel(list[0]);
	const first = ISO.exec(list[0]);
	const last = ISO.exec(list.at(-1));
	if (!first || !last) return `${list[0]} – ${list.at(-1)}`;
	const monthA = monthOf(first[2]);
	const monthB = monthOf(last[2]);
	if (first[1] === last[1] && first[2] === last[2]) {
		if (first[3] === last[3]) return dayLabel(list[0]);
		return `${Number(first[3])}–${Number(last[3])} ${monthA}`;
	}
	return `${Number(first[3])} ${monthA} – ${Number(last[3])} ${monthB}`;
}

export function quietRunLabel(dates, base = "No activity") {
	const window = dateWindow(dates);
	return window ? `${base} · ${window}` : base;
}
