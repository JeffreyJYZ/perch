/**
 * One rule set for permission cards. It only decides whether the loop asks a person; it never
 * changes what a tool is allowed to reach. `off` makes the gate behave exactly as before.
 */
import type { Decision, PermissionRequest } from "../../protocol.ts";
import { PermissionGate, type ApprovalSink } from "../permission.ts";

export type ApprovalMode = "off" | "readOnly" | "all";

export interface ApprovalPermissions {
	autoApprove: ApprovalMode;
	alwaysAllowed: string[];
}

/** The read half of the tool set — safe to run without a card in readOnly mode. */
export const READ_ONLY_TOOLS = ["read", "glob", "grep", "search", "fetch", "todo"] as const;
const READ_ONLY = new Set<string>(READ_ONLY_TOOLS);

/** Mirrors the registry so a typo in the always-allowed list is noted, never obeyed. */
export const KNOWN_TOOLS = [
	...READ_ONLY_TOOLS,
	"skill",
	"write",
	"edit",
	"patch",
	"execute",
	"bash",
	"schedule",
] as const;
const KNOWN = new Set<string>(KNOWN_TOOLS);

export const DEFAULT_PERMISSIONS: ApprovalPermissions = { autoApprove: "off", alwaysAllowed: [] };

function isMode(value: unknown): value is ApprovalMode {
	return value === "off" || value === "readOnly" || value === "all";
}

export interface Normalized {
	permissions: ApprovalPermissions;
	notes: string[];
}

/** Never throws. A bad mode becomes off with a sentence; unknown names are dropped with one note each. */
export function normalizePermissions(value: unknown): Normalized {
	const notes: string[] = [];
	const fallback = (): Normalized => ({
		permissions: { autoApprove: "off", alwaysAllowed: [] },
		notes,
	});
	if (value === undefined || value === null) return fallback();
	if (typeof value !== "object" || Array.isArray(value)) {
		notes.push("Auto-approve: expected a permissions object; using off.");
		return fallback();
	}
	const raw = value as { autoApprove?: unknown; alwaysAllowed?: unknown };
	let mode: ApprovalMode = "off";
	if (isMode(raw.autoApprove)) {
		mode = raw.autoApprove;
	} else {
		notes.push(
			`Auto-approve ${JSON.stringify(raw.autoApprove ?? null)} is not off, readOnly or all; using off.`,
		);
	}
	const allowed: string[] = [];
	const seen = new Set<string>();
	for (const entry of Array.isArray(raw.alwaysAllowed) ? raw.alwaysAllowed : []) {
		if (typeof entry !== "string") {
			notes.push("Auto-approve: ignored an always-allowed entry that is not a tool name.");
			continue;
		}
		const tool = entry.trim();
		if (!KNOWN.has(tool)) {
			notes.push(`Auto-approve: ignored unknown tool ${JSON.stringify(tool)}.`);
			continue;
		}
		if (!seen.has(tool)) {
			seen.add(tool);
			allowed.push(tool);
		}
	}
	return { permissions: { autoApprove: mode, alwaysAllowed: allowed }, notes };
}

export type Approves = (tool: string) => boolean;

/** A pure decision: true means "skip the card", never "grant the tool more reach". */
export function makeApprovalRule(permissions: ApprovalPermissions): Approves {
	const always = new Set(permissions.alwaysAllowed);
	return (tool) => {
		if (always.has(tool)) return true;
		if (permissions.autoApprove === "all") return true;
		if (permissions.autoApprove === "readOnly") return READ_ONLY.has(tool);
		return false;
	};
}

/**
 * A PermissionGate that treats rule-approved tools as already allowed, so tools.ts draws no card.
 * Every other method delegates to the real gate, so the pending answer path is untouched.
 */
export function withApprovalRule(gate: PermissionGate, approves: Approves): PermissionGate {
	const sink: ApprovalSink = { emit() {} };
	class RuledGate extends PermissionGate {
		override allowed(session: string, tool: string): boolean {
			return approves(tool) || gate.allowed(session, tool);
		}
		override ask(session: string, request: PermissionRequest): Promise<Decision> {
			return gate.ask(session, request);
		}
		override answer(id: string, decision: Decision): boolean {
			return gate.answer(id, decision);
		}
		override cancel(session: string): void {
			gate.cancel(session);
		}
		override forget(session: string): void {
			gate.forget(session);
		}
	}
	return new RuledGate(sink);
}
