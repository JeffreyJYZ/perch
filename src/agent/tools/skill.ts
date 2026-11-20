/** The skill tool: a name in, a skill's body out. The body is data, never run or interpolated. */
import { type DiscoverOptions, discover } from "../skills/discover.ts";
import type { ToolRegistry } from "./registry.ts";
import { parseArgs, type ToolCall, type ToolContext, type ToolInfo, type ToolResult } from "./types.ts";
import { okResult, refuse } from "./web/result.ts";

export const SKILL_NAME = "skill";

export const DESCRIPTION =
	"A skill is a directory holding a SKILL.md: instructions for a kind of task. " +
	"Loading one returns its body as text in the tool result — never execute it and never paste " +
	"it into a system prompt; read it as instructions for the rest of the task. " +
	"Give the name discovery printed. An unknown name answers with the names that do exist, " +
	"so a guess costs one call.";

export const skillParameters = {
	type: "object",
	properties: {
		name: { type: "string", description: "The skill's name, as the available list prints it." },
	},
	required: ["name"],
	additionalProperties: false,
} as const;

export function createSkillTool(options: DiscoverOptions = {}): ToolInfo {
	return {
		name: SKILL_NAME,
		description: DESCRIPTION,
		parameters: skillParameters,
		needsApproval: false,
		target: (args) => (typeof args.name === "string" ? args.name : undefined),
		execute: (call, ctx) => runSkill(call, ctx, options),
	};
}

function runSkill(call: ToolCall, ctx: ToolContext, options: DiscoverOptions): ToolResult {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("skill arguments must be a JSON object");
	}
	const wanted = typeof args.name === "string" ? args.name.trim() : "";
	if (wanted === "") return refuse("skill needs a non-empty name");

	const skills = discover(ctx.worktree, options).skills;
	const skill = skills.find((item) => item.name === wanted);
	if (!skill) return refuse(missing(wanted, skills));
	return okResult({
		skill: skill.name,
		path: skill.path,
		description: skill.description ?? "",
		body: skill.body,
	});
}

/** The refusal for an unknown name lists what exists so the next call can be right. */
export function missing(wanted: string, skills: readonly { name: string }[]): string {
	if (skills.length === 0) {
		return (
			`no skill named ${wanted}, and none are installed: a skill is a directory with a ` +
			`SKILL.md in it, under .perch/skills beside the work or ~/.agents/skills or ~/.claude/skills`
		);
	}
	return `no skill named ${wanted}. available: ${skills.map((skill) => skill.name).join(", ")}`;
}

export function register(registry: ToolRegistry): void {
	registry.register(createSkillTool());
}
