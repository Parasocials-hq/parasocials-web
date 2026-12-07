// AudioWorklet: microphone (context rate, usually 48 kHz) → 16 kHz mono
// PCM16 frames of 20 ms (320 samples), plus what the call page needs to tell
// a human voice from other sounds. Posted to the main thread as
// { pcm: ArrayBuffer, rms, pitch, low, sub }:
//   rms    loudness of the frame
//   pitch  0..1, how clearly the frame repeats at a voice pitch (75-400 Hz)
//   low    share of the energy below ~1.2 kHz (voices; not hiss or clatter)
//   sub    share of the energy below ~160 Hz (thumps, bangs and slams)
// Bangs, clicks, typing, rustling and clattering fail at least one of these;
// speech passes all three. The same maths is in the test harness, so a
// change here must be re-checked there.
class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;          // fractional read position into the input stream
    this.prev = 0;         // last input sample of the previous block
    this.frame = new Int16Array(320);
    this.fill = 0;
    this.sumSq = 0;
    // Voice features (all at 16 kHz).
    this.lp = 0; this.lp2 = 0;            // two one-pole low-passes, ~1.2 kHz
    this.sb = 0; this.sb2 = 0;            // two one-pole low-passes, ~160 Hz
    this.loSq = 0; this.subSq = 0;
    this.dec = new Float32Array(320);     // previous + current frame of the low band at 8 kHz
    this.decFill = 160;
  }

  // How clearly the last 40 ms repeat at a voice pitch: the best normalised
  // autocorrelation over lags 20-106 at 8 kHz (400-75 Hz).
  pitchStrength() {
    const buf = this.dec, n = buf.length;
    let mean = 0;
    for (let i = 0; i < n; i++) mean += buf[i];
    mean /= n;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = buf[i] - mean;
    let best = 0;
    for (let lag = 20; lag < 107; lag++) {
      let ab = 0, aa = 0, bb = 0;
      for (let i = 0; i < n - lag; i++) { const a = x[i], b = x[i + lag]; ab += a * b; aa += a * a; bb += b * b; }
      const c = ab / Math.sqrt(aa * bb + 1e-12);
      if (c > best) best = c;
    }
    return best;
  }

  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    // Linear-interpolating resampler; a light average first keeps aliasing low.
    while (this.pos < input.length) {
      const i = Math.floor(this.pos);
      const frac = this.pos - i;
      const a = i === 0 ? this.prev : input[i - 1];
      const b = input[i];
      let s = a + (b - a) * frac;
      if (s > 1) s = 1; else if (s < -1) s = -1;
      const k = this.fill;
      this.frame[this.fill++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      this.sumSq += s * s;
      this.lp = 0.63 * s + 0.37 * this.lp;
      this.lp2 = 0.63 * this.lp + 0.37 * this.lp2;
      this.sb = 0.061 * s + 0.939 * this.sb;
      this.sb2 = 0.061 * this.sb + 0.939 * this.sb2;
      this.loSq += this.lp2 * this.lp2;
      this.subSq += this.sb2 * this.sb2;
      if ((k & 1) === 0) this.dec[this.decFill++] = this.lp2;
      if (this.fill === this.frame.length) {
        const pitch = this.pitchStrength();
        const all = this.sumSq + 1e-12;
        const pcm = this.frame.slice().buffer;
        this.port.postMessage({ pcm, rms: Math.sqrt(this.sumSq / this.frame.length), pitch, low: this.loSq / all, sub: this.subSq / all }, [pcm]);
        this.fill = 0; this.sumSq = 0; this.loSq = 0; this.subSq = 0;
        this.dec.copyWithin(0, 160); this.decFill = 160;
      }
      this.pos += this.ratio;
    }
    this.pos -= input.length;
    this.prev = input[input.length - 1];
    return true;
  }
}
registerProcessor('pcm-capture', PcmCapture);
