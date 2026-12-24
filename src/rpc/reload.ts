// The config.reload handler. A real reload re-reads settings.json from disk, reconciles the
// configured MCP servers into the running host, re-discovers skills for the app's cwd, and answers
// the same settings view settings.get returns. Agents, commands and plugins have no registry in
// this app, so they are deliberately absent from the answer.

import { readMcpServers, type McpServerConfig } from "../agent/mcp/config.ts";
import type { McpHost } from "../agent/mcp/host.ts";
import { settingsView } from "../store/mcp-servers.ts";
import { skillsCommand, type ListedSkill, type SkillsAnswer } from "./skills.ts";

type Args = Record<string, unknown>;

export interface ReloadAnswer {
	ok: true;
	servers: number;
	skills: ListedSkill[];
	settings: Record<string, unknown>;
}

/** Test seams: the real defaults all read from disk on every call, never a cached object. */
export interface ReloadDeps {
	readServers?: () => McpServerConfig[];
	listSkills?: (args: Args) => SkillsAnswer;
	view?: () => Record<string, unknown>;
}

/** One reload: reconcile what is on disk, rediscover skills, hand back a fresh settings view. */
export async function reloadCommand(
	_args: Args,
	mcp: Pick<McpHost, "reconcile">,
	deps: ReloadDeps = {},
): Promise<ReloadAnswer> {
	const readServers = deps.readServers ?? readMcpServers;
	const listSkills = deps.listSkills ?? ((args: Args) => skillsCommand(args));
	const view = deps.view ?? settingsView;
	const configured = readServers();
	// A reconcile failure rejects with the backend's own sentence; the page draws it verbatim.
	await mcp.reconcile(configured);
	let skills: ListedSkill[] = [];
	try {
		// A missing or unreadable skills root never blocks a configuration reload.
		skills = listSkills({}).skills;
	} catch {
		skills = [];
	}
	return { ok: true, servers: configured.length, skills, settings: view() };
}
