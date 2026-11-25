/** CSS shorthand expansion shared by the layout and clipping rules. */
export function sides(value: string | undefined): number[] {
	const parts = (value ?? "").split(/\s+/).map(Number.parseFloat).filter(Number.isFinite);
	if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
	if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
	if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
	return parts.length === 4 ? parts : [0, 0, 0, 0];
}
