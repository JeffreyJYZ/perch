// The queue strip: one row per pending prompt, above the composer. It never owns a draft,
// never cancels a turn, and only redraws from state or from a remove command's answer.

function row(item, index, remove) {
	const li = document.createElement("li");
	li.className = "queue-row";
	const text = document.createElement("span");
	text.className = "queue-text";
	text.textContent = typeof item?.text === "string" ? item.text : "";
	const x = document.createElement("button");
	x.type = "button";
	x.className = "queue-remove";
	x.textContent = "×";
	x.setAttribute("aria-label", `Remove queued prompt ${index + 1}`);
	x.addEventListener("click", () => void remove(index));
	li.append(text, x);
	return li;
}

export function mount(root, ctx) {
	if (!root) return { draw() {} };
	// `role=list` restores semantics Safari drops on a flex <ul> (list-style: none).
	const list = document.createElement("ul");
	list.className = "queue-list";
	list.setAttribute("role", "list");
	root.setAttribute("aria-live", "polite");
	root.append(list);

	function draw() {
		const items = ctx.state?.get("queue") ?? [];
		root.hidden = items.length === 0;
		list.replaceChildren(...items.map((item, index) => row(item, index, remove)));
	}

	async function remove(at) {
		const id = ctx.state?.get("activeId");
		if (!id) return;
		const answer = await ctx.invoke("queue", { id, op: "remove", at });
		if (answer?.ok && Array.isArray(answer.items)) ctx.state.set("queue", answer.items);
	}

	ctx.subscribe((keys) => {
		if (keys.includes("queue") || keys.includes("activeId")) draw();
	});
	draw();
	return { draw, remove };
}
