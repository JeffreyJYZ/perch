import { expect, test } from "bun:test";
import { maskedPreview, pairingLink } from "./pairing-link.js";

test("pairingLink builds the perch connect scheme with the URL verbatim and an encoded token", () => {
	const link = pairingLink("http://127.0.0.1:4317", "tok=en&x=1");
	expect(link).toBe("perch://connect?url=http://127.0.0.1:4317&token=tok%3Den%26x%3D1");
	expect(link).toContain("http://127.0.0.1:4317");
	const url = new URL(link);
	expect(url.protocol).toBe("perch:");
	expect(url.searchParams.get("url")).toBe("http://127.0.0.1:4317");
	expect(url.searchParams.get("token")).toBe("tok=en&x=1");
});

test("maskedPreview keeps the URL readable and replaces the token with dots", () => {
	expect(maskedPreview("http://127.0.0.1:4317")).toBe(
		"perch://connect?url=http://127.0.0.1:4317&token=••••",
	);
});
