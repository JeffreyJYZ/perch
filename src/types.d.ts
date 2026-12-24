// Text and asset imports, declared so the type checker accepts them.
//
// crust compiles its AppKit shim from `.c` files imported as text (`shim/10_prelude.c` with
// `{ type: "text" }`), and its own sources are checked through our tsconfig because Bun resolves the
// package as TypeScript. Declaring the shapes here keeps those files type-clean without turning the
// check off for our own code.

declare module "*.c" {
	const source: string;
	export default source;
}

declare module "*.png" {
	const path: string;
	export default path;
}
