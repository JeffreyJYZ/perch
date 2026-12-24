// Page commands for the review lane: per-session comments and git init/status.
// Kept out of rpc.ts so the registration loop there stays the single place COMMANDS is enforced.
import { readMeta } from "../store/session-files.ts";
import {
	addComment,
	listComments,
	removeComment,
	type ReviewComment,
} from "../store/review-comments.ts";
import { hasRepo, initRepo, REPO_REFUSAL, type GitRunner } from "../store/git-init.ts";

const NEEDS_SESSION = "review.comments needs a known session";
const NEEDS_TEXT = "review.comments needs text";
const NEEDS_OP = "review.comments needs a known op";
const NEEDS_AT = "review.comments needs a comment timestamp";
const GIT_SESSION = "git needs a known session";

type Args = Record<string, unknown>;

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

/** One shared known-session gate; a corrupt or missing meta is one refusal sentence. */
function worktreeOf(id: string, refusal: string): string {
	if (!id) throw new Error(refusal);
	try {
		return readMeta(id).worktree;
	} catch {
		throw new Error(refusal);
	}
}

export interface CommentAnswer {
	ok: true;
	comments: ReviewComment[];
}

/** `op` is list/add/remove. Every change answers with the redrawn list for that path. */
export function reviewCommentsCommand(args: Args): CommentAnswer {
	const id = text(args, "id");
	const refusal = NEEDS_SESSION;
	worktreeOf(id, refusal);
	const path = text(args, "path");
	const op = text(args, "op");
	if (op === "add") {
		const body = text(args, "text").trim();
		if (!body) throw new Error(NEEDS_TEXT);
		const at = typeof args.at === "number" && Number.isFinite(args.at) ? args.at : Date.now();
		return { ok: true, comments: addComment(id, path, body, at) };
	}
	if (op === "remove") {
		if (typeof args.at !== "number" || !Number.isFinite(args.at)) throw new Error(NEEDS_AT);
		return { ok: true, comments: removeComment(id, path, args.at) };
	}
	if (op === "list") return { ok: true, comments: listComments(id, path) };
	throw new Error(NEEDS_OP);
}

export interface RepoAnswer {
	ok: true;
	repo: boolean;
}

/** Read-only repo state so the pane draws Create Git repo only when there is none. */
export function gitStatusCommand(args: Args): RepoAnswer {
	const worktree = worktreeOf(text(args, "id"), GIT_SESSION);
	return { ok: true, repo: hasRepo(worktree) };
}

export interface GitInitAnswer {
	ok: true;
	path: string;
}

/** `run` is injectable so a test can prove a confirmed press spawns exactly once. */
export async function gitInitCommand(args: Args, run?: GitRunner): Promise<GitInitAnswer> {
	const worktree = worktreeOf(text(args, "id"), GIT_SESSION);
	if (hasRepo(worktree)) throw new Error(REPO_REFUSAL);
	return await initRepo(worktree, run);
}

/** Spread into extraCommands so the COMMANDS coverage gate sees one handler per name. */
export const reviewCommands = {
	"review.comments": (args: Args) => reviewCommentsCommand(args),
	"git.status": (args: Args) => gitStatusCommand(args),
	"git.init": (args: Args) => gitInitCommand(args),
};
