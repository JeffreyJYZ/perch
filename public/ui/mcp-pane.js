// MCP servers in the settings pane. Add, Enable/Disable and Remove go through settings.save,
// the path that already reconciles the running host. Retry calls mcp.retry for that one server.

const REFUSALS = {
	name: 'MCP server "name": enter a name.',
	duplicate: (name) => `MCP server "name": duplicate name "${name}".`,
	command: 'MCP server "command": a Local server needs a command.',
	url: 'MCP server "url": a Remote server needs an http(s) URL.',
};

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

function input(placeholder, aria) {
	const el = document.createElement("input");
	el.type = "text";
	el.className = "field-input";
	el.placeholder = placeholder;
	el.setAttribute("aria-label", aria);
	return el;
}

function button(label, aria) {
	const el = document.createElement("button");
	el.type = "button";
	el.textContent = label;
	el.setAttribute("aria-label", aria);
	return el;
}

/** One form cell: a micro-mono label stacked over its control, sharing the grid. */
function field(label, control) {
	const wrap = document.createElement("label");
	wrap.className = "mcp-field";
	if (typeof label === "string") {
		const tag = document.createElement("span");
		tag.className = "mcp-field-label";
		tag.textContent = label;
		label = tag;
	}
	wrap.append(label, control);
	return wrap;
}

/** Refusals name the field that is wrong, before anything is sent to the store. */
function validate(list) {
	const seen = new Set();
	for (const server of list) {
		const name = typeof server.name === "string" ? server.name.trim() : "";
		if (!name) return REFUSALS.name;
		if (seen.has(name)) return REFUSALS.duplicate(name);
		seen.add(name);
		if (server.transport === "stdio") {
			if (typeof server.command !== "string" || !server.command.trim()) return REFUSALS.command;
		} else if (server.transport === "http") {
			if (!/^https?:\/\//i.test(server.url || "")) return REFUSALS.url;
		}
	}
	return "";
}

export function mount(root, ctx) {
	const box = document.createElement("section");
	box.className = "field mcp-pane";
	const title = document.createElement("h3");
	title.className = "label";
	title.textContent = "MCP servers";
	const body = document.createElement("div");
	body.className = "mcp-body mcp-rows";
	const list = document.createElement("div");
	list.className = "mcp-list";
	const note = document.createElement("p");
	note.className = "field-hint mcp-note";
	note.setAttribute("aria-live", "polite");
	const name = input("server-name", "MCP server name");
	const transport = document.createElement("select");
	transport.className = "field-input";
	transport.setAttribute("aria-label", "MCP transport");
	for (const [value, label] of [["stdio", "Local"], ["http", "Remote"]]) {
		const option = document.createElement("option");
		Object.assign(option, { value, textContent: label });
		transport.append(option);
	}
	transport.value = "stdio";
	const target = input("npx server", "MCP command or URL");
	const targetLabel = document.createElement("span");
	targetLabel.className = "mcp-field-label mcp-target-label";
	const add = button("Add server", "Add MCP server");
	const addRow = document.createElement("div");
	addRow.className = "mcp-add";
	const targetField = field(targetLabel, target);
	targetField.className = "mcp-field mcp-field-target";
	addRow.append(field("Name", name), field("Transport", transport), targetField, add);

	body.append(list, addRow, note);
	box.append(title, body);
	root.append(box);
	let servers = [];

	function targetHint() {
		const local = transport.value === "stdio";
		targetLabel.textContent = local ? "Command" : "URL";
		target.placeholder = local ? "npx server" : "https://example.com/mcp";
		target.setAttribute("aria-label", local ? "MCP command" : "MCP URL");
	}

	function row(server, index) {
		const line = document.createElement("div");
		line.className = "mcp-row";
		const label = document.createElement("span");
		label.className = "mcp-name";
		label.textContent = server.name;
		const kind = document.createElement("span");
		kind.className = "mcp-kind";
		kind.textContent = server.transport === "http" ? "Remote" : "Local";
		const toggle = button(server.enabled === false ? "Enable" : "Disable", `Enable or disable ${server.name}`);
		toggle.addEventListener("click", () => {
			commit(
				servers.map((item, at) =>
					at === index ? { ...item, enabled: item.enabled === false } : item,
				),
			);
		});
		const retry = button("Retry", `Retry ${server.name}`);
		retry.addEventListener("click", () => {
			note.textContent = "";
			void Promise.resolve(ctx.command("mcp.retry", { name: server.name })).then(
				(answer) => {
					note.textContent = `Retried ${server.name}: ${answer?.servers ?? 0} MCP servers.`;
				},
				(e) => {
					note.textContent = msg(e);
				},
			);
		});
		const remove = button("Remove", `Remove ${server.name}`);
		let armed = false;
		remove.addEventListener("click", () => {
			if (!armed) {
				armed = true;
				remove.textContent = "Press again to remove";
				return;
			}
			commit(servers.filter((_, at) => at !== index));
		});
		const actions = document.createElement("div");
		actions.className = "mcp-actions";
		actions.append(toggle, retry, remove);
		line.append(label, kind, actions);
		return line;
	}

	function render() {
		list.replaceChildren();
		if (servers.length === 0) {
			const empty = document.createElement("p");
			empty.className = "mcp-empty";
			empty.textContent = "No servers configured yet. Add one with Add server.";
			list.append(empty);
			return;
		}
		servers.forEach((server, index) => list.append(row(server, index)));
	}

	function commit(next) {
		const refusal = validate(next);
		if (refusal) {
			note.textContent = refusal;
			return false;
		}
		note.textContent = "";
		servers = next;
		render();
		void Promise.resolve(ctx.command("settings.save", { mcpServers: next })).catch((e) => {
			note.textContent = "MCP servers: save failed: " + msg(e);
		});
		return true;
	}

	add.addEventListener("click", () => {
		const entry = { name: name.value.trim(), transport: transport.value };
		if (entry.transport === "stdio") entry.command = target.value.trim();
		else entry.url = target.value.trim();
		if (commit([...servers, entry])) {
			name.value = "";
			target.value = "";
		}
	});
	transport.addEventListener("change", targetHint);
	ctx.subscribe(() => {
		const fromState = ctx.state.settings?.mcpServers;
		if (Array.isArray(fromState)) servers = fromState.map((server) => ({ ...server }));
		render();
	});
	targetHint();
	render();
}
