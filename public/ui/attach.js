// Page-side image rules. Numbers and the refusal sentence mirror src/protocol.ts; the page cannot
// import a TS module, so this is the page's copy of that part of the contract.

export const LIMITS = { bytes: 10 * 1024 * 1024, files: 4 };
export const TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/** One file's data URL split into the media type and the base64 bytes the wire carries. */
export function readImage(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error(`could not read "${file.name}"`));
		reader.onload = () => {
			const url = String(reader.result || "");
			const comma = url.indexOf(",");
			const mediaType = url.slice(5, url.indexOf(";"));
			resolve({ name: file.name || "image", mediaType, bytes: url.slice(comma + 1) });
		};
		reader.readAsDataURL(file);
	});
}

/** Files to read and a refusal sentence, or an empty refusal when every file is accepted. */
export function validate(files, have) {
	const accepted = [];
	let room = LIMITS.files - have;
	for (const file of files) {
		if (room <= 0) return { accepted, refusal: `Only ${LIMITS.files} images per prompt.` };
		if (!TYPES.includes(file.type)) {
			return {
				accepted,
				refusal: `"${file.name}": unsupported image type; use PNG, JPEG, GIF or WebP.`,
			};
		}
		if (file.size > LIMITS.bytes) {
			const size = (file.size / (1024 * 1024)).toFixed(1);
			return {
				accepted,
				refusal: `"${file.name}": ${size} MiB is over the ${LIMITS.bytes / (1024 * 1024)} MiB limit.`,
			};
		}
		accepted.push(file);
		room--;
	}
	return { accepted, refusal: "" };
}

/** Validate, read and stage files into `state`; `update` redraws when bytes land. */
export function acceptFiles(files, state, setNote, update) {
	const result = validate(Array.from(files || []), state.attachments.length + state.loading);
	if (result.refusal) {
		setNote(result.refusal);
		return;
	}
	if (!result.accepted.length) return;
	setNote("");
	state.loading += result.accepted.length;
	update();
	Promise.all(result.accepted.map(readImage))
		.then((added) => {
			state.attachments = state.attachments.concat(added);
		})
		.catch((e) => {
			setNote("Attach image — " + (e?.message || String(e)));
		})
		.finally(() => {
			state.loading -= result.accepted.length;
			update();
		});
}

/** One chip per staged attachment, each with a remove control. */
export function drawChips(host, attachments, onRemove) {
	host.replaceChildren();
	for (const a of attachments) {
		const chip = document.createElement("span");
		chip.className = "attach-chip";
		const img = document.createElement("img");
		img.src = `data:${a.mediaType};base64,${a.bytes}`;
		img.alt = a.name;
		const name = document.createElement("span");
		name.textContent = a.name;
		const remove = document.createElement("button");
		remove.type = "button";
		remove.textContent = "×";
		remove.setAttribute("aria-label", `Remove ${a.name}`);
		remove.addEventListener("click", () => onRemove(a));
		chip.append(img, name, remove);
		host.append(chip);
	}
}

/** Refusal naming the model when its provider did not state vision support. */
export function visionRefusal(model, models) {
	const found = (models || []).find((entry) => entry.id === model);
	if (found && found.vision === true) return "";
	return `Images need a model whose provider states vision support; "${model}" does not state it.`;
}
