// Separator probe for the settings section heads. Counts only *container* hairlines
// between a head's text baseline and the first row below it: a control's own box edge
// is not a separator, so inputs/selects/buttons/rows with both edges are excluded by
// width and by tag. Prints JSON, one entry per section, for a before/after pair.
(() => {
	const TARGETS = ["notifications", "provider", "appearance", "skills", "about"];
	const form = document.querySelector("#settings .settings");
	if (!form) return JSON.stringify({ error: "settings form missing" });
	const out = [];
	for (const name of TARGETS) {
		const section = document.querySelector(`#section-${name}`);
		if (!section) {
			out.push({ name, missing: true });
			continue;
		}
		const head =
			[...section.children].find(
				(n) =>
					/^(label|h[1-6])$/i.test(n.tagName) &&
					String(n.className).split(/\s+/).some((c) => c === "label" || c === "field-label"),
			) ?? null;
		// Provider has no head of its own; its index label is the nested Provider label.
		const headNode = head ?? section.querySelector(".field-label, .label");
		const secRect = section.getBoundingClientRect();
		const cs = getComputedStyle(section);
		const contentLeft = secRect.left + parseFloat(cs.paddingLeft);
		const contentWidth = secRect.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
		const headRect = headNode.getBoundingClientRect();
		// First row of content: first element after the head that owns text or a control.
		const siblings = [...section.children];
		const headIndex = siblings.indexOf(headNode);
		const firstRow = headIndex >= 0 ? siblings[headIndex + 1] : null;
		const rowRect = firstRow?.getBoundingClientRect();
		const bandTop = headRect.bottom;
		const bandBottom = rowRect ? rowRect.top : secRect.bottom;
		const separators = [];
		const walk = (node) => {
			const tag = node.tagName.toLowerCase();
			if (!["input", "select", "button", "textarea"].includes(tag)) {
				const r = node.getBoundingClientRect();
				const s = getComputedStyle(node);
				if (r.height > 0 && r.width >= contentWidth - 2 && Math.abs(r.left - contentLeft) <= 2) {
					const bt = parseFloat(s.borderTopWidth);
					const bb = parseFloat(s.borderBottomWidth);
					if (bt > 0 && s.borderTopStyle !== "none") {
						const y = r.top + bt / 2;
						if (y >= bandTop - 0.6 && y <= bandBottom + 0.6) {
							separators.push({ y: +y.toFixed(1), side: "top", color: s.borderTopColor, width: s.borderTopWidth, who: `${tag}.${String(node.className).split(/\s+/)[0]}` });
						}
					}
					if (bb > 0 && s.borderBottomStyle !== "none") {
						const y = r.bottom - bb / 2;
						if (y >= bandTop - 0.6 && y <= bandBottom + 0.6) {
							separators.push({ y: +y.toFixed(1), side: "bottom", color: s.borderBottomColor, width: s.borderBottomWidth, who: `${tag}.${String(node.className).split(/\s+/)[0]}` });
						}
					}
				}
			}
			for (const kid of node.children) walk(kid);
		};
		walk(section);
		separators.sort((a, b) => a.y - b.y);
		const merged = [];
		for (const item of separators) {
			const last = merged.at(-1);
			if (last && Math.abs(last.y - item.y) < 0.8) {
				last.who += "+" + item.who;
				continue;
			}
			merged.push({ ...item });
		}
		const hs = getComputedStyle(headNode);
		out.push({
			name,
			headText: String(headNode.textContent || "").trim().slice(0, 24),
			headTextBottom: +headRect.bottom.toFixed(1),
			firstRowTop: rowRect ? +rowRect.top.toFixed(1) : null,
			ruleCount: merged.length,
			rules: merged,
			headStyle: `${hs.fontSize} ${hs.letterSpacing} ${hs.textTransform}`,
		});
	}
	return JSON.stringify(out, null, 2);
})();
