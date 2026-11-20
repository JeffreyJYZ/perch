// Incremental server-sent-events decoder. Feed arbitrary byte slices; get whole
// `data:` payloads back as soon as their blank line arrives.

export class SseDecoder {
	private pending = "";
	private data: string[] = [];
	private readonly utf8 = new TextDecoder();

	/** Decode a byte slice, returning every event completed by it. */
	feed(bytes: Uint8Array): string[] {
		this.pending += this.utf8.decode(bytes, { stream: true });
		const events: string[] = [];
		let nl: number;
		while ((nl = this.pending.indexOf("\n")) !== -1) {
			let line = this.pending.slice(0, nl);
			this.pending = this.pending.slice(nl + 1);
			if (line.endsWith("\r")) line = line.slice(0, -1);
			this.consume(line, events);
		}
		return events;
	}

	/** Flush at end of body: an unterminated last line is still an event. */
	finish(): string[] {
		const events: string[] = [];
		this.pending += this.utf8.decode();
		if (this.pending) {
			let line = this.pending;
			this.pending = "";
			if (line.endsWith("\r")) line = line.slice(0, -1);
			this.consume(line, events);
		}
		if (this.data.length) {
			events.push(this.data.join("\n"));
			this.data = [];
		}
		return events;
	}

	private consume(line: string, events: string[]): void {
		if (!line) {
			if (this.data.length) {
				events.push(this.data.join("\n"));
				this.data = [];
			}
			return;
		}
		if (line.startsWith(":")) return; // heartbeat/comment
		if (!line.startsWith("data:")) return; // event:, id:, retry: carry nothing we need
		let value = line.slice(5);
		if (value.startsWith(" ")) value = value.slice(1);
		this.data.push(value);
	}
}
