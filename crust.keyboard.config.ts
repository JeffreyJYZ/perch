// Walkthrough-only config. A query marker arms the page driver; the window is never
// activated and the testing namespace grants every drive/query verb. Dev only: a
// built bundle has no driver script and no CRUST_TEST namespace.
import base from "./crust.config.ts";

const capabilities = base.security.capabilities.filter((capability) => capability.name !== "testing");

export default {
	...base,
	windows: [{ ...base.windows[0], url: "/?keyboard=1" }],
	testing: { activation: "none" as const },
	security: {
		...base.security,
		capabilities: [...capabilities, { name: "testing", actions: ["testing:*"] }],
	},
};
