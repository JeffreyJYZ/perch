// WebAudio isn't available in a unit test and no app is launched: a fake context
// records oscillators and a fake warn records refusals. No file, no dependency.
import { expect, test } from "bun:test";
import { createSound } from "./notify-sound.js";

function fake({ reject = false } = {}) {
	const instances = [];
	let made = 0;
	class FakeContext {
		constructor() {
			made += 1;
			if (reject) throw new Error("blocked");
			this.currentTime = 0;
			this.destination = {};
			this.oscillators = [];
			instances.push(this);
		}
		createOscillator() {
			const osc = {
				frequency: { value: 0 },
				connect() {},
				start(at) { this.started = at; },
				stop(at) { this.stopped = at; },
			};
			this.oscillators.push(osc);
			return osc;
		}
		createGain() {
			return { gain: newGainParam(), connect() {} };
		}
	}
	function newGainParam() {
		return {
			setValueAtTime() {},
			linearRampToValueAtTime() {},
			exponentialRampToValueAtTime() {},
		};
	}
	return { Ctor: FakeContext, instances, made: () => made };
}

function soundWith(f) {
	const warns = [];
	const sound = createSound({ audioContext: () => f.Ctor, warn: (line) => warns.push(line) });
	return { sound, warns };
}

test("no context is created until a sound actually plays", () => {
	const f = fake();
	const { sound, warns } = soundWith(f);
	expect(f.made()).toBe(0);
	expect(warns).toEqual([]);
	sound.playDone();
	expect(f.made()).toBe(1);
});

test("the done chime is two ascending notes from one reused context", () => {
	const f = fake();
	const { sound } = soundWith(f);
	sound.playDone();
	sound.playDone();
	expect(f.made()).toBe(1);
	expect(f.instances).toHaveLength(1);
	const freqs = f.instances[0].oscillators.map((osc) => osc.frequency.value);
	expect(freqs).toEqual([660, 880, 660, 880]);
});

test("the failure tone is a single lower note", () => {
	const f = fake();
	const { sound } = soundWith(f);
	sound.playFail();
	const freqs = f.instances[0].oscillators.map((osc) => osc.frequency.value);
	expect(freqs).toEqual([180]);
});

test("the approval-ask tone is the same single lower note as a failure", () => {
	const f = fake();
	const { sound } = soundWith(f);
	sound.playAsk();
	const freqs = f.instances[0].oscillators.map((osc) => osc.frequency.value);
	expect(freqs).toEqual([180]);
});

test("no AudioContext logs one quiet line and plays nothing", () => {
	const warns = [];
	const sound = createSound({ audioContext: () => undefined, warn: (line) => warns.push(line) });
	sound.playDone();
	sound.playFail();
	sound.playDone();
	expect(warns).toHaveLength(1);
	expect(warns[0]).toContain("no AudioContext");
});

test("a rejected context logs one quiet line", () => {
	const f = fake({ reject: true });
	const { sound, warns } = soundWith(f);
	sound.playDone();
	sound.playFail();
	expect(warns).toHaveLength(1);
	expect(warns[0]).toContain("blocked");
});
