/**
 * Shared fixture rows for the separator rule's tests. Split out so both test
 * files use one dump shape; a fixture that drifts between files would test two
 * different rules.
 */
import type { ElementRecord } from "./dump.ts";

export const base = (overrides: Partial<ElementRecord> = {}): ElementRecord => ({
	i: 0,
	parent: -1,
	tag: "div",
	id: "",
	classes: [],
	role: "",
	href: "",
	align: "",
	hidden: false,
	ariaHidden: "",
	tabindex: "",
	disabled: false,
	authoredMargin: "0px",
	text: "",
	rect: { x: 0, y: 0, w: 600, h: 40, right: 600, bottom: 40 },
	scroll: { w: 600, h: 40, cw: 600, ch: 40 },
	style: {
		fontSize: "11px",
		lineHeight: "15px",
		color: "rgb(255, 255, 255)",
		backgroundColor: "rgb(0, 0, 0)",
		padding: "24px",
		margin: "0px",
		gap: "0px",
		borderRadius: "4px",
		overflow: "visible",
		overflowX: "visible",
		overflowY: "visible",
		textOverflow: "clip",
		position: "static",
		fontWeight: "400",
		display: "block",
		height: "40px",
		borderTopWidth: "0px",
		borderTopStyle: "none",
		borderBottomWidth: "0px",
		borderBottomStyle: "none",
	},
	...overrides,
});

export const hairline = (side: "top" | "bottom"): Record<string, string> => ({
	[`border${side === "top" ? "Top" : "Bottom"}Width`]: "1px",
	[`border${side === "top" ? "Top" : "Bottom"}Style`]: "solid",
});

/**
 * A settings form with one section: a head band closing at y=100, then a first row
 * starting at y=112. `children` under test decides how many hairlines sit in that band.
 */
export function form(...children: ElementRecord[]): ElementRecord[] {
	const root = base({ i: 0, tag: "form", classes: ["settings"], rect: { x: 0, y: 0, w: 600, h: 900, right: 600, bottom: 900 } });
	const section = base({ i: 1, parent: 0, tag: "section", id: "section-notifications", classes: ["field"], rect: { x: 0, y: 0, w: 600, h: 400, right: 600, bottom: 400 } });
	const head = base({ i: 2, parent: 1, tag: "h3", classes: ["label"], text: "Notifications", rect: { x: 24, y: 24, w: 552, h: 16, right: 576, bottom: 40 }, style: { ...base().style, ...hairline("bottom"), height: "16px" } });
	return [root, section, head, ...children];
}
