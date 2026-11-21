// Turn-end sounds. One WebAudio context, created lazily on the first enabled play:
// no context at load, no audio file, no dependency. A refusal is one console line,
// never a transcript note. Oscillators are generated, so nothing is fetched or decoded.

const DONE_NOTES = [660, 880];
const FAIL_NOTE = 180;
const VOLUME = 0.06;

export function createSound({
	audioContext = () => globalThis.AudioContext ?? globalThis.webkitAudioContext,
	warn = (line) => console.warn(line),
} = {}) {
	let context = null;
	let refused = false;
	const warnOnce = (line) => {
		if (refused) return;
		refused = true;
		warn(line);
	};

	function playing() {
		if (context) return context;
		let Ctor;
		try {
			Ctor = audioContext();
		} catch (error) {
			warnOnce(`sound unavailable: ${String(error?.message ?? error)}`);
			return null;
		}
		if (!Ctor) {
			warnOnce("sound unavailable: no AudioContext");
			return null;
		}
		try {
			context = new Ctor();
		} catch (error) {
			warnOnce(`sound unavailable: ${String(error?.message ?? error)}`);
			return null;
		}
		return context;
	}

	function tone(c, freq, at, duration) {
		const osc = c.createOscillator();
		const gain = c.createGain();
		osc.frequency.value = freq;
		gain.gain.setValueAtTime(0, at);
		gain.gain.linearRampToValueAtTime(VOLUME, at + 0.015);
		gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
		osc.connect(gain);
		gain.connect(c.destination);
		osc.start(at);
		osc.stop(at + duration + 0.02);
	}

	function play(notes) {
		const c = playing();
		if (!c) return;
		try {
			let offset = 0;
			for (const freq of notes) {
				tone(c, freq, c.currentTime + offset, 0.16);
				offset += 0.18;
			}
		} catch (error) {
			warnOnce(`sound failed: ${String(error?.message ?? error)}`);
		}
	}

	return {
		/** Two ascending notes, played once per finished turn. */
		playDone() {
			play(DONE_NOTES);
		},
		/** One lower note, played once per failed turn. */
		playFail() {
			play([FAIL_NOTE]);
		},
		/** The same low tone for an arriving permission card; no new sound asset. */
		playAsk() {
			play([FAIL_NOTE]);
		},
	};
}
