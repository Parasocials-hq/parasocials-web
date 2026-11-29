// AudioWorklet: microphone (context rate, usually 48 kHz) → 16 kHz mono
// PCM16 frames of 20 ms (320 samples), plus the frame's RMS for voice
// activity detection. Posted to the main thread as { pcm: ArrayBuffer, rms }.
class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;          // fractional read position into the input stream
    this.prev = 0;         // last input sample of the previous block
    this.frame = new Int16Array(320);
    this.fill = 0;
    this.sumSq = 0;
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
      this.frame[this.fill++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      this.sumSq += s * s;
      if (this.fill === this.frame.length) {
        const pcm = this.frame.slice().buffer;
        this.port.postMessage({ pcm, rms: Math.sqrt(this.sumSq / this.frame.length) }, [pcm]);
        this.fill = 0; this.sumSq = 0;
      }
      this.pos += this.ratio;
    }
    this.pos -= input.length;
    this.prev = input[input.length - 1];
    return true;
  }
}
registerProcessor('pcm-capture', PcmCapture);
