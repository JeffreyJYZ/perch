/**
 * Browser glue for the hover audit: the documented preview server, one private agent-browser
 * session, and a small CDP client that moves the browser's own mouse. No GUI launch, no OS pointer.
 */
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");
export const PREVIEW = "http://127.0.0.1:4317/";
const PAGE_TEXT = "Fix poll cursor after reload";

export type Preview = { stop: () => void };

async function up(): Promise<boolean> {
	try {
		const response = await fetch(PREVIEW, { signal: AbortSignal.timeout(700) });
		return response.ok;
	} catch {
		return false;
	}
}

/** Reuse the documented server when it is already listening; otherwise start one for this run. */
export async function ensurePreview(): Promise<Preview> {
	if (await up()) return { stop: () => {} };
	const proc = Bun.spawn(["bun", "scripts/preview.ts"], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
	for (let attempt = 0; attempt < 60; attempt++) {
		if (await up()) return { stop: () => proc.kill() };
		await Bun.sleep(100);
	}
	proc.kill();
	throw new Error("preview server did not answer on 4317");
}

export function agent(args: string[], session?: string): string {
	const command = session ? ["agent-browser", "--session", session, ...args] : ["agent-browser", ...args];
	const proc = Bun.spawnSync(command, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
	const out = proc.stdout.toString().trim();
	if (proc.exitCode !== 0) {
		throw new Error(`${command.join(" ")}: ${proc.stderr.toString().trim() || out}`);
	}
	return out;
}

export function sessionName(): string {
	// The worktree name is stable, so two audit runs would share one browser and one reload would
	// kill the other's CDP target. The pid keeps each run private without changing the prefix.
	const stable = agent(["session", "id", "--scope", "worktree", "--prefix", "hover-audit"]).trim();
	return `${stable}-${process.pid}`;
}

export function launch(session: string): void {
	agent(["set", "viewport", "1440", "900"], session);
	agent(["open", PREVIEW], session);
	agent(["wait", "--text", PAGE_TEXT], session);
}

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };

export class Cdp {
	private readonly ws: WebSocket;
	private readonly pending = new Map<number, Pending>();
	private next = 0;
	private session: string | undefined;
	private opened: Promise<void>;

	private constructor(ws: WebSocket) {
		this.ws = ws;
		this.opened = new Promise((resolve, reject) => {
			ws.addEventListener("open", () => resolve(), { once: true });
			ws.addEventListener("error", () => reject(new Error("CDP socket failed")), { once: true });
		});
		ws.addEventListener("message", (event) => {
			const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: { message?: string } };
			if (typeof message.id !== "number") return;
			const pending = this.pending.get(message.id);
			if (!pending) return;
			clearTimeout(pending.timer);
			this.pending.delete(message.id);
			if (message.error) pending.reject(new Error(message.error.message || JSON.stringify(message.error)));
			else pending.resolve(message.result);
		});
	}

	static async connect(url: string): Promise<Cdp> {
		const cdp = new Cdp(new WebSocket(url));
		await cdp.opened;
		await cdp.attach();
		return cdp;
	}

	private send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
		return new Promise((resolve, reject) => {
			const id = ++this.next;
			const timer = setTimeout(() => {
				this.pending.delete(id);
				reject(new Error(`CDP ${method} timed out`));
			}, 15_000);
			this.pending.set(id, { resolve, reject, timer });
			this.ws.send(JSON.stringify({ id, method, params, ...(this.session ? { sessionId: this.session } : {}) }));
		});
	}

	private async attach(): Promise<void> {
		const targets = (await this.send("Target.getTargets")) as { targetInfos: { targetId: string; type: string; url: string }[] };
		const page = targets.targetInfos.find((target) => target.type === "page" && target.url.includes("4317"));
		if (!page) throw new Error("no preview page target");
		const attached = (await this.send("Target.attachToTarget", { targetId: page.targetId, flatten: true })) as { sessionId: string };
		this.session = attached.sessionId;
	}

	async eval<T>(expression: string): Promise<T> {
		const result = (await this.send("Runtime.evaluate", {
			expression,
			awaitPromise: true,
			returnByValue: true,
		})) as { result?: { value?: T }; exceptionDetails?: { text?: string } };
		if (result.exceptionDetails) throw new Error(`page eval: ${result.exceptionDetails.text || "failed"}`);
		return result.result?.value as T;
	}

	async hover(x: number, y: number): Promise<void> {
		await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
	}

	/** Timing only: no state rule reads prefers-reduced-motion, and scrolls land at once. */
	/** Press and release at a point; the page sees a real :active state, not a synthetic class. */
	async press(x: number, y: number): Promise<void> {
		await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
	}

	async release(x: number, y: number): Promise<void> {
		await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
	}

	async reducedMotion(): Promise<void> {
		await this.send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
	}

	close(): void {
		this.ws.close();
	}
}
