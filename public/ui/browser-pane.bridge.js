// The one crust funnel for the browser pane: every command answers {ok,value} or {ok:false,reason}.
// A refusal is a typed {ok:false,message} answer or a throw; crust's own sentence stays verbatim.

const sentence = (error) => String(error?.message ?? error);

function refusal(answer) {
	if (answer && typeof answer === "object" && answer.ok === false) {
		return typeof answer.message === "string" ? answer.message : "request failed";
	}
	return "";
}

export function createCaller(crust, label) {
	return async function call(command, args = {}) {
		try {
			const answer = await crust?.invoke?.("browser", command, { label, ...args });
			const reason = refusal(answer);
			return reason ? { ok: false, reason } : { ok: true, value: answer };
		} catch (error) {
			return { ok: false, reason: sentence(error) };
		}
	};
}
