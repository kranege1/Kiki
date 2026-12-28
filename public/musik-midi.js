/* Web MIDI Keyboard Input Helper for Kiki Musik-Werkstatt (/musik) */

/**
 * Parses a raw MIDI message Uint8Array into a normalized event object.
 * Handles Note On, Note Off (including Note On with velocity 0), and Sustain Pedal (CC 64).
 */
export function parseMidiMessage(data) {
  if (!data || data.length < 2) return null;
  const status = data[0];
  if (status >= 0xf8) return null; // ignore realtime clock / active sensing
  const type = status & 0xf0;
  const ch = status & 0x0f;
  const d1 = data[1] ?? 0;
  const d2 = data[2] ?? 0;

  if (type === 0x90) {
    if (d2 > 0) return { type: 'noteon', midi: d1, vel: d2 / 127, ch };
    return { type: 'noteoff', midi: d1, ch };
  }
  if (type === 0x80) {
    return { type: 'noteoff', midi: d1, ch };
  }
  if (type === 0xb0 && d1 === 64) {
    return { type: 'sustain', down: d2 >= 64, ch };
  }
  return null;
}

/**
 * Connects to all available USB / Bluetooth MIDI input devices via the Web MIDI API.
 * Supports hot-plugging (onstatechange) and cleanly disconnects on request.
 */
export function createWebMidiInput({ onNoteOn, onNoteOff, onSustain, onStateChange } = {}) {
  let access = null;
  let connected = false;

  const listNames = () => {
    if (!access) return [];
    const names = [];
    for (const input of access.inputs.values()) {
      if (input.state === 'connected') names.push(input.name || 'MIDI-Gerät');
    }
    return names;
  };

  const handleMessage = (ev) => {
    const parsed = parseMidiMessage(ev?.data);
    if (!parsed) return;
    if (parsed.type === 'noteon') onNoteOn?.(parsed.midi, parsed.vel, parsed.ch);
    else if (parsed.type === 'noteoff') onNoteOff?.(parsed.midi, parsed.ch);
    else if (parsed.type === 'sustain') onSustain?.(parsed.down, parsed.ch);
  };

  const bindInputs = () => {
    if (!access) return;
    for (const input of access.inputs.values()) {
      input.onmidimessage = input.state === 'connected' ? handleMessage : null;
    }
    onStateChange?.(listNames());
  };

  async function connect() {
    if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
      return { ok: false, reason: 'unsupported' };
    }
    try {
      access = await navigator.requestMIDIAccess({ sysex: false });
      connected = true;
      access.onstatechange = bindInputs;
      bindInputs();
      return { ok: true, names: listNames() };
    } catch {
      return { ok: false, reason: 'denied' };
    }
  }

  function disconnect() {
    if (access) {
      for (const input of access.inputs.values()) input.onmidimessage = null;
      access.onstatechange = null;
    }
    access = null;
    connected = false;
    onStateChange?.([]);
  }

  return {
    connect,
    disconnect,
    isConnected: () => connected,
    getDeviceNames: listNames,
    isSupported: () => typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function',
  };
}
