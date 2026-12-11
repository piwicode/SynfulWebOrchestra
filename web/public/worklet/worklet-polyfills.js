// Minimal polyfills for AudioWorkletGlobalScope (Chrome omits TextDecoder and URL)
if (typeof globalThis.TextDecoder === 'undefined') {
  globalThis.TextDecoder = class TextDecoder {
    decode(input) {
      if (!input) return '';
      const bytes = input instanceof Uint8Array ? input : new Uint8Array(input.buffer || input, input.byteOffset || 0, input.byteLength || input.length || 0);
      let out = '';
      for (let i = 0; i < bytes.length; i++) {
        out += String.fromCharCode(bytes[i]);
      }
      return out;
    }
  };
}

if (typeof globalThis.URL === 'undefined') {
  globalThis.URL = class URL {
    constructor(url, base) {
      this.href = base ? `${String(base).replace(/\/[^/]*$/, '/')}${url}` : String(url);
    }
    toString() {
      return this.href;
    }
  };
}
