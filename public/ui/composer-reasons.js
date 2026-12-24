// Why Send is disabled, in one ladder. Shared by the composer's hint and the
// button's aria-describedby so every refusal has the same spoken explanation.
import { DISABLED_HINT, EMPTY_HINT, LOADING_HINT, WAIT_HINT } from "./composer-dom.js";
import { NO_MODEL } from "./header-facts.js";

export const QUEUE_HINT = "Enter queues · Shift+Enter newline · / commands";
export const SEND_HINT = "Enter send · Shift+Enter newline · / commands";

export function sendReason({ noSession, noModel, waiting, loading, empty }) {
	if (noSession) return DISABLED_HINT;
	if (noModel) return NO_MODEL;
	if (waiting) return WAIT_HINT;
	if (loading) return LOADING_HINT;
	if (empty) return EMPTY_HINT;
	return null;
}
