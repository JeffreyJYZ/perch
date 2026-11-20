/** Registry-by-name: `specs()` is computed from what is registered, so a new tool needs no loop edit. */
import { type ToolCall, type ToolContext, type ToolExecutor, type ToolInfo, type ToolResult } from "./types.ts";

export class ToolRegistry implements ToolExecutor {
	readonly #tools = new Map<string, ToolInfo>();

	register(tool: ToolInfo): this {
		if (!tool.name) throw new Error("tool name must not be empty");
		if (this.#tools.has(tool.name)) throw new Error(`tool "${tool.name}" is already registered`);
		this.#tools.set(tool.name, tool);
		return this;
	}

	names(): string[] {
		return [...this.#tools.keys()];
	}

	specs(): unknown[] {
		return [...this.#tools.values()].map((tool) => ({
			type: "function",
			function: {
				name: tool.name,
				description: tool.description,
				parameters: tool.parameters ?? { type: "object", properties: {} },
			},
		}));
	}

	describe(name: string): ToolInfo | undefined {
		return this.#tools.get(name);
	}

	async call(call: ToolCall, ctx: ToolContext): Promise<ToolResult> {
		const tool = this.#tools.get(call.name);
		if (!tool) return { output: `unknown tool "${call.name}"`, failed: true };
		if (!tool.execute) return { output: `tool "${call.name}" has no executor`, failed: true };
		return await tool.execute(call, ctx);
	}
}
