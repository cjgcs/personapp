/* ==========================================================================
   AETHER // Pure Offline Web Audio Synthesizer
   Generates avionics chimes & ambient focus soundscapes with zero external files.
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var ctx = null;
  var ambientNodes = [];
  var masterGain = null;
  var currentSound = 'off';
  var currentVolume = 0.35;

  function ensureContext() {
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, durationSec, type) {
    var sampleRate = audioCtx.sampleRate;
    var length = sampleRate * durationSec;
    var buffer = audioCtx.createBuffer(2, length, sampleRate);

    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var i = 0; i < length; i++) {
        var white = Math.random() * 2 - 1;
        if (type === 'pink') {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        } else {
          // Soft brown/warm noise
          b0 = (b0 + 0.025 * white) / 1.025;
          data[i] = b0 * 2.2;
        }
      }
    }
    return buffer;
  }

  function stopAmbient() {
    if (masterGain && ctx) {
      try {
        var now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
      } catch (e) {}
    }

    var nodesToStop = ambientNodes.slice();
    ambientNodes = [];
    setTimeout(function () {
      nodesToStop.forEach(function (node) {
        try {
          if (typeof node.stop === 'function') node.stop();
          if (typeof node.disconnect === 'function') node.disconnect();
        } catch (e) {}
      });
    }, 280);
  }

  function startAmbient(mode) {
    stopAmbient();
    currentSound = mode;

    if (mode === 'off') return;

    var audioCtx = ensureContext();
    if (!audioCtx) return;

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    masterGain.gain.linearRampToValueAtTime(Math.max(0.001, currentVolume * 0.65), audioCtx.currentTime + 0.6);
    masterGain.connect(audioCtx.destination);
    ambientNodes.push(masterGain);

    if (mode === 'white') {
      var src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(audioCtx, 4, 'brown');
      src.loop = true;

      var lowpass = audioCtx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 950;

      src.connect(lowpass);
      lowpass.connect(masterGain);
      src.start();
      ambientNodes.push(src, lowpass);
    } else if (mode === 'rain') {
      var rainSrc = audioCtx.createBufferSource();
      rainSrc.buffer = createNoiseBuffer(audioCtx, 5, 'pink');
      rainSrc.loop = true;

      var bandpass = audioCtx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1150;
      bandpass.Q.value = 0.55;

      var highshelf = audioCtx.createBiquadFilter();
      highshelf.type = 'lowpass';
      highshelf.frequency.value = 2800;

      // Subtle slow modulation to emulate natural rain ebb & flow
      var lfo = audioCtx.createOscillator();
      var lfoGain = audioCtx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain);
      lfoGain.connect(bandpass.frequency);

      rainSrc.connect(bandpass);
      bandpass.connect(highshelf);
      highshelf.connect(masterGain);

      rainSrc.start();
      lfo.start();
      ambientNodes.push(rainSrc, bandpass, highshelf, lfo, lfoGain);
    } else if (mode === 'drone') {
      // Deep space calm harmonic cockpit hum (C2 + G2 + D3 soft filtered)
      var freqs = [65.41, 98.0, 130.81, 196.0];
      var filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;

      var padLfo = audioCtx.createOscillator();
      var padLfoGain = audioCtx.createGain();
      padLfo.frequency.value = 0.08;
      padLfoGain.gain.value = 75;
      padLfo.connect(padLfoGain);
      padLfoGain.connect(filter.frequency);

      filter.connect(masterGain);
      padLfo.start();
      ambientNodes.push(filter, padLfo, padLfoGain);

      freqs.forEach(function (f, idx) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 4;
        g.gain.value = idx === 0 ? 0.22 : (0.14 / (idx + 0.5));
        osc.connect(g);
        g.connect(filter);
        osc.start();
        ambientNodes.push(osc, g);
      });
    }
  }

  function setVolume(volPercent) {
    currentVolume = Math.max(0, Math.min(1, Number(volPercent) / 100));
    if (masterGain && ctx && currentSound !== 'off') {
      var now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, currentVolume * 0.65), now + 0.12);
    }
  }

  function playChime(kind) {
    var audioCtx = ensureContext();
    if (!audioCtx) return;

    var now = audioCtx.currentTime;
    // Crisp futuristic harmonic arpeggio
    var notes = kind === 'breakDone'
      ? [523.25, 659.25, 783.99]          // C5 -> E5 -> G5 (re-engage focus)
      : [587.33, 880.0, 1174.66, 1318.51]; // D5 -> A5 -> D6 -> E6 (focus complete)

    notes.forEach(function (freq, idx) {
      var start = now + idx * 0.11;
      var osc = audioCtx.createOscillator();
      var sub = audioCtx.createOscillator();
      var gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(freq * 2, start);

      var subGain = audioCtx.createGain();
      subGain.gain.setValueAtTime(0.04, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

      osc.connect(gain);
      sub.connect(subGain);
      subGain.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(start);
      sub.start(start);
      osc.stop(start + 0.75);
      sub.stop(start + 0.75);
    });
  }

  window.Aether.Audio = {
    startAmbient: startAmbient,
    stopAmbient: stopAmbient,
    setVolume: setVolume,
    playChime: playChime,
    getCurrentSound: function () { return currentSound; }
  };
})();
