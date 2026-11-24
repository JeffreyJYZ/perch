// The two bridge calls the composer makes: a named command and a prompt send whose
// queue position is drawn before the queue event arrives. No DOM and no keys here.

const msg = (e) => (e == null ? "request failed" : typeof e === "string" ? e : e.message || String(e));

export function invoke(ctx, setNote) {
	function act(name, args, fail) {
		setNote("");
		try {
			Promise.resolve(ctx.command(name, args)).catch((e) => {
				setNote(fail + " — " + msg(e));
			});
		} catch (e) {
			setNote(fail + " — " + msg(e));
		}
	}

	function sendPrompt(args) {
		setNote("");
		try {
			Promise.resolve(ctx.command("prompt.send", args))
				.then((answer) => {
					const at = answer?.queued ? answer.position : undefined;
					if (!Number.isInteger(at) || !ctx.state.set) return;
					const items = (ctx.state.get("queue") ?? []).slice();
					items[at - 1] = { text: args.text };
					ctx.state.set("queue", items);
				})
				.catch((e) => setNote("Prompt: not sent — " + msg(e)));
		} catch (e) {
			setNote("Prompt: not sent — " + msg(e));
		}
	}

	return { act, sendPrompt };
}
