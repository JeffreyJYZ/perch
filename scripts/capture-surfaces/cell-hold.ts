/** Hold the main window for a dock capture and always release it, even when the capture throws. */
export type HoldApp = {
	invoke: (namespace: string, command: string, args?: Record<string, unknown>) => Promise<{ ok?: boolean }>;
};

export async function withHold(
	app: HoldApp,
	label: string,
	fn: () => Promise<void>,
	ttlMs = 60000,
): Promise<void> {
	const held = await app.invoke("testing", "hold", { label, ttlMs });
	if (!held?.ok) throw new Error(`hold failed ${JSON.stringify(held)}`);
	try {
		await fn();
	} finally {
		try {
			await app.invoke("testing", "release", { label });
		} catch {}
	}
}
