/** Backend-side check of the page's attachment shape. Nothing here logs the bytes. */
import { ATTACHMENT_LIMITS, isImageMediaType, type Attachment } from "../protocol.ts";

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/** Decode a base64 payload only to measure it; the string itself is never echoed. */
export function byteCount(bytes: string): number {
	return Buffer.from(bytes, "base64").byteLength;
}

/** Accept the shape `protocol.ts` defines, refusing anything that could smuggle a bad payload. */
export function attachmentsFrom(value: unknown): Attachment[] {
	if (value === undefined || value === null) return [];
	if (!Array.isArray(value)) throw new Error("attachments must be an array");
	if (value.length > ATTACHMENT_LIMITS.files) {
		throw new Error(`too many attachments: at most ${ATTACHMENT_LIMITS.files}`);
	}
	return value.map((raw, index) => {
		if (typeof raw !== "object" || raw === null) {
			throw new Error(`attachment ${index + 1} is not an object`);
		}
		const entry = raw as Record<string, unknown>;
		const name = typeof entry.name === "string" && entry.name ? entry.name : `attachment ${index + 1}`;
		const mediaType = entry.mediaType;
		if (typeof mediaType !== "string" || !isImageMediaType(mediaType)) {
			throw new Error(`attachment "${name}": unsupported media type ${JSON.stringify(mediaType)}`);
		}
		const bytes = entry.bytes;
		if (typeof bytes !== "string" || !BASE64.test(bytes)) {
			throw new Error(`attachment "${name}": bytes must be base64`);
		}
		const size = byteCount(bytes);
		if (size === 0) throw new Error(`attachment "${name}": empty image`);
		if (size > ATTACHMENT_LIMITS.bytes) {
			throw new Error(
				`attachment "${name}": ${size} bytes exceeds the ${ATTACHMENT_LIMITS.bytes} byte limit`,
			);
		}
		return { name, mediaType, bytes };
	});
}
