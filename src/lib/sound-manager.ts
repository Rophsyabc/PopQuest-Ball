import * as Tone from 'tone';

export const playSound = (type: 'pop' | 'shoot' | 'win' | 'fail' | 'powerup' | 'explode' | 'combo', soundEnabled: boolean) => {
  if (!soundEnabled) return;
  
  try {
    if (Tone.getContext().state !== 'running') {
      Tone.start();
    }

    const poly = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.01, decay: 0.1, sustain: 0.1, release: 0.1 }
    }).toDestination();

    switch (type) {
      case 'pop':
        poly.triggerAttackRelease("C5", "16n");
        break;
      case 'shoot':
        const noise = new Tone.NoiseSynth({
          noise: { type: "white" },
          envelope: { attack: 0.001, decay: 0.05, sustain: 0 }
        }).toDestination();
        noise.triggerAttackRelease("32n");
        poly.triggerAttackRelease("G2", "32n");
        break;
      case 'win':
        poly.triggerAttackRelease(["C4", "E4", "G4", "C5"], "4n");
        break;
      case 'fail':
        poly.triggerAttackRelease(["G2", "Eb2", "C2"], "2n");
        break;
      case 'powerup':
        poly.triggerAttackRelease("E6", "8n");
        break;
      case 'combo':
        poly.triggerAttackRelease("G5", "16n");
        setTimeout(() => poly.triggerAttackRelease("C6", "16n"), 100);
        break;
      case 'explode':
        const boom = new Tone.MembraneSynth().toDestination();
        boom.triggerAttackRelease("C1", "4n");
        break;
    }
  } catch (e) {
    console.error("Audio error", e);
  }
};
