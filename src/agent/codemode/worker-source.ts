/**
 * Worker program as source text, not a file. `crust build` emits no separate worker file, so a
 * `new Worker(new URL("./worker.ts", ...))` would break in the bundled app. An eval worker keeps
 * the same sandbox in both `bun test` and the built binary; the source is plain JS with no imports
 * beyond the two built-ins, and the vm context below is the actual security boundary.
 */
export const WORKER_SOURCE = String.raw`
const threads = require("node:worker_threads");
const vm = require("node:vm");
const port = threads.parentPort;
if (!port) throw new Error("code-mode worker needs a parent port");
const code = threads.workerData.code;
const timeoutMs = threads.workerData.timeoutMs;

function field(error, key) {
  if (error !== null && typeof error === "object" && key in error) {
    const value = error[key];
    if (typeof value === "string") return value;
  }
  return undefined;
}
function messageOf(error) {
  return field(error, "message") || String(error);
}
function lineOf(error) {
  const stack = field(error, "stack");
  if (!stack) return undefined;
  const match = /(?:execute\.js|<anonymous>):(\d+)/.exec(stack) || /:(\d+):\d+/.exec(stack);
  return match ? Number(match[1]) : undefined;
}
function serialise(value) {
  try { return JSON.stringify(value) ?? "null"; }
  catch { return JSON.stringify(String(value)); }
}

let nextId = 0;
const pending = new Map();
const tools = new Proxy(Object.create(null), {
  get(_target, name) {
    if (typeof name !== "string") return undefined;
    return function (args) {
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve: resolve, reject: reject });
        try {
          port.postMessage({ type: "call", id: id, name: name, args: args ?? {} });
        } catch {
          pending.delete(id);
          reject(new Error("tools." + name + ": arguments must be plain, cloneable values"));
        }
      });
    };
  }
});
port.on("message", function (reply) {
  if (!reply || reply.type !== "result") return;
  const waiting = pending.get(reply.id);
  if (!waiting) return;
  pending.delete(reply.id);
  if (reply.error !== undefined) waiting.reject(new Error(reply.error));
  else waiting.resolve(reply.value);
});

const sandbox = Object.create(null);
sandbox.tools = tools;
sandbox.console = Object.freeze({ log() {}, warn() {}, error() {}, info() {}, debug() {} });
const context = vm.createContext(sandbox, {
  codeGeneration: { strings: false, wasm: false },
});

(async function () {
  try {
    const script = new vm.Script("(async () => { " + code + " })()", { filename: "execute.js" });
    const promise = script.runInContext(context, { timeout: timeoutMs });
    port.postMessage({ type: "done", serialised: serialise(await promise) });
  } catch (error) {
    const reason = messageOf(error);
    // A vm deadline is a timeout, same as the parent's wall-clock kill. Report it as one.
    port.postMessage({ type: "error", reason, line: lineOf(error), timedOut: /timed out after \d+ms/.test(reason) });
  }
})();
`;
