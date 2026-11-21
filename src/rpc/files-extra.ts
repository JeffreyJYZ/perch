// The file.* handlers, extracted from extra.ts by responsibility so that file remains a
// registry and extra.ts stays under the 200-line cap. A refusal is a typed value: the tree
// draws the sentence in its own note instead of the page's invoke() dropping it in a transcript.
import { fileList, fileRead, filesSearch, type Args } from "./files.ts";

type Handler = (args: Args) => unknown | Promise<unknown>;

export type FileCommands = "file.list" | "file.read" | "files.search";

export const fileCommands: Record<FileCommands, Handler> = {
	"file.list": fileList,
	"file.read": fileRead,
	"files.search": filesSearch,
};
