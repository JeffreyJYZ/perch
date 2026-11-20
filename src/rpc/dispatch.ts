/**
 * The one dispatch wrapper. Page commands, the scheduler and the HTTP routes all call this handle,
 * so a command's name, duration and failure sentence are written once, from one place. A capability
 * refusal never reaches here — crust's `bridge.refuse` already names the capability.
 */
import { commandLine } from "../log.ts";

export type Args = Record<string, unknown>;
export type Handler = (args: Args) => unknown | Promise<unknown>;
export type Handlers = Record<string, Handler>;
export type Dispatch = (name: string, args?: Args) => unknown | Promise<unknown>;

function asError(error: unknown): Error {
	return error instanceof Error ? error : new Error(String(error));
}

/** Log one line after the call settles, then hand the value or the original error straight back. */
export function createDispatch(handlers: Handlers): Dispatch {
	return (name, args = {}) => {
		const start = performance.now();
		const ended = (result: unknown): void =>
			commandLine(name, args, Math.round(performance.now() - start), result);
		let result: unknown;
		try {
			const handler = handlers[name];
			if (!handler) throw new Error(`unknown command ${name}`);
			result = handler(args);
		} catch (error) {
			ended(asError(error));
			throw error;
		}
		if (result && typeof (result as PromiseLike<unknown>).then === "function") {
			return Promise.resolve(result).then(
				(value) => {
					ended(value);
					return value;
				},
				(error) => {
					ended(asError(error));
					throw error;
				},
			);
		}
		ended(result);
		return result;
	};
}
