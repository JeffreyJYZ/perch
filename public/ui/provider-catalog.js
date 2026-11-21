// The one provider catalogue. Pure data: labels and their canonical base URLs.
// No DOM, no events, no save — provider-pane.js builds the row and wires clicks.
// Split from provider-pane.js to respect the 200-line cap.
export const PROVIDER_CATALOG = [
	{ label: "OpenRouter", url: "https://openrouter.ai/api/v1" },
	{ label: "OpenAI", url: "https://api.openai.com/v1" },
	{ label: "Ollama", url: "http://127.0.0.1:11434/v1" },
	{ label: "LM Studio", url: "http://127.0.0.1:1234/v1" },
	{ label: "Custom", url: null }, // focuses the field, changes nothing
];

export const CUSTOM_LABEL = "Custom";

// Canonical base URL for a preset label. null for Custom and unknown labels.
export function presetUrl(label) {
	return PROVIDER_CATALOG.find((p) => p.label === label)?.url ?? null;
}
