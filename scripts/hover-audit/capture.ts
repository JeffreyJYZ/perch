/**
 * Driver-facing capture types, the one CONFIG, and the two scripts sent to the page.
 * The page function itself lives in capture-page.ts so each file stays a readable unit.
 */
import { ACTION_ROW, FOCUSABLE, INTERACTIVE, NATIVE_CLICK, ROWISH, STYLE_PROPS, SUB_PROPS } from "./selectors.ts";
import { pageCapture } from "./capture-page.ts";

export type NodeState = { key: string; kind: "full" | "sub"; style: string[] };
export type Capture = {
	id: number;
	tag: string;
	cls: string;
	role: string;
	label: string;
	active: boolean;
	rowish: boolean;
	listRow: boolean;
	textEntry: boolean;
	nativeControl: boolean;
	appHover: boolean;
	nativeClick: boolean;
	clickHandler: boolean;
	actionRow: boolean;
	focusable: boolean;
	hasActions: boolean;
	marker: boolean;
	card: string | null;
	own: string[];
	borderWidths: string[];
	pseudo: string[];
	nodes: NodeState[];
};

export const CONFIG = {
	selector: INTERACTIVE,
	rowish: ROWISH,
	nativeClick: NATIVE_CLICK,
	actionRow: ACTION_ROW,
	focusable: FOCUSABLE,
	list: '[role="list"], [role="listbox"], ul, ol, .pick-list, .session-list, .file-list',
	props: STYLE_PROPS,
	subProps: SUB_PROPS,
	ancestors: 3,
	descendants: 1000,
	root: "",
} as const;

export const collectScript = (root = "") =>
	`(${pageCapture.toString()})(${JSON.stringify({ ...CONFIG, root })})`;
export const readScript = (id: number) => `(${pageCapture.toString()})(${JSON.stringify(CONFIG)}, ${id})`;
