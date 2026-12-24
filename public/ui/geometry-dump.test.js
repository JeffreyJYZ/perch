// The collector and its bridge handler. No window, no launch: a fake DOM proves
// visibility filtering, parent links, one JSON line per element, and the final count.
import { expect, test } from "bun:test";
import { createGeometryAction } from "./geometry-action.js";
import { collectGeometry } from "./geometry-dump.js";

function element(tag, options = {}) {
	return {
		tagName: tag,
		id: options.id ?? "",
		className: options.className ?? "",
		childNodes: options.text ? [{ nodeType: 3, nodeValue: options.text }] : [],
		parentElement: options.parent ?? null,
		getAttribute: (name) => options.attrs?.[name] ?? null,
		hasAttribute: (name) => Object.hasOwn(options.attrs ?? {}, name),
		disabled: options.disabled === true,
		getBoundingClientRect: () =>
			options.rect ?? { x: 0, y: 0, width: 100, height: 20, right: 100, bottom: 20 },
		scrollWidth: options.scrollWidth ?? 100,
		scrollHeight: options.scrollHeight ?? 20,
		clientWidth: options.clientWidth ?? 100,
		clientHeight: options.clientHeight ?? 20,
	};
}

const STYLE = {
	fontSize: "14px",
	lineHeight: "20px",
	color: "rgb(1, 2, 3)",
	backgroundColor: "rgb(9, 9, 9)",
	padding: "4px",
	margin: "0px",
	gap: "8px",
	borderRadius: "4px",
	overflow: "visible",
	overflowX: "visible",
	overflowY: "visible",
	whiteSpace: "normal",
	textOverflow: "clip",
	position: "static",
	fontWeight: "400",
	display: "block",
	height: "80px",
	visibility: "visible",
};

function fixture() {
	const parent = element("div", {
		className: "group",
		rect: { x: 0, y: 0, width: 100, height: 80, right: 100, bottom: 80 },
	});
	const child = element("button", {
		id: "go",
		className: "primary small",
		text: "  Send  now ",
		parent,
		attrs: { role: "button", "data-align": "baseline", "aria-hidden": "true", tabindex: "-1", disabled: "" },
		rect: { x: 4, y: 4, width: 28, height: 28, right: 32, bottom: 32 },
	});
	const hidden = element("p", {
		parent,
		rect: { x: 0, y: 40, width: 0, height: 20, right: 0, bottom: 60 },
	});
	const root = { querySelectorAll: () => [parent, child, hidden] };
	const styles = new Map([
		[parent, { ...STYLE }],
		[child, { ...STYLE, fontSize: "13px", color: "rgb(9, 9, 9)", backgroundColor: "rgb(1, 2, 3)" }],
		[hidden, { fontSize: "13px", visibility: "visible", display: "block" }],
	]);
	return { root, styles };
}

function withStyles(styles, run) {
	const saved = globalThis.getComputedStyle;
	globalThis.getComputedStyle = (target) => styles.get(target);
	try {
		return run();
	} finally {
		globalThis.getComputedStyle = saved;
	}
}

test("collector keeps visible elements, links parent indices, and owns only its text", () => {
	const { root, styles } = fixture();
	const rows = withStyles(styles, () => collectGeometry(root));
	expect(rows.length).toBe(2);
	expect(rows[0].parent).toBe(-1);
	expect(rows[1].parent).toBe(0);
	expect(rows[1].text).toBe("Send now");
	expect(rows[1].classes).toEqual(["primary", "small"]);
	expect(rows[1].role).toBe("button");
	expect(rows[1].align).toBe("baseline");
	expect(rows[1].ariaHidden).toBe("true");
	expect(rows[1].tabindex).toBe("-1");
	expect(rows[1].disabled).toBe(true);
	expect(rows[1].rect.w).toBe(28);
	expect(rows[1].style.fontSize).toBe("13px");
});

test("collector returns nothing without a document", () => {
	expect(collectGeometry(null)).toEqual([]);
	expect(collectGeometry({ querySelectorAll: () => [] })).toEqual([]);
});

test("handler writes one JSON line per element then the count, through logging.write", async () => {
	const { root, styles } = fixture();
	const messages = [];
	const crust = {
		invoke: async (ns, cmd, args) => {
			messages.push([ns, cmd, args.message]);
		},
	};
	const lines = [];
	const action = createGeometryAction({
		crust,
		logLine: async (_level, message) => {
			lines.push(message);
		},
		warn: () => {},
	});
	const previous = globalThis.document;
	globalThis.document = root;
	try {
		await withStyles(styles, () => action());
	} finally {
		globalThis.document = previous;
	}
	const elements = lines.filter((line) => line.startsWith("geometry:element "));
	expect(elements.length).toBe(2);
	expect(JSON.parse(elements[0].slice("geometry:element ".length)).id).toBe("");
	expect(lines[lines.length - 1]).toBe("geometry dump 2 elements");
	expect(messages.every(([ns, cmd]) => ns === "logging" && cmd === "write")).toBe(true);
});

test("handler with no bridge warns and writes nothing", async () => {
	const warns = [];
	const action = createGeometryAction({
		crust: null,
		logLine: () => {},
		warn: (line) => warns.push(line),
	});
	await action();
	expect(warns).toEqual(["geometry dump failed: no crust bridge"]);
});
