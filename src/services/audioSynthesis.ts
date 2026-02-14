import * as Tone from 'tone';

export class AudioSynthesisService {
  private oscillator: Tone.Oscillator | null = null;
  private gainNode: Tone.Gain | null = null;
  private isPlaying = false;

  private minFrequency = 200;
  private maxFrequency = 1200;
  private currentFrequency = 440;
  private currentVolume = 0;

  async initialize(): Promise<void> {
    await Tone.start();

    this.oscillator = new Tone.Oscillator({
      frequency: this.currentFrequency,
      type: 'sine'
    }).start();

    this.gainNode = new Tone.Gain(0).toDestination();
    this.oscillator.connect(this.gainNode);

    this.isPlaying = true;
  }

  setVolume(normalizedValue: number | null): void {
    if (!this.gainNode) return;

    if (normalizedValue === null) {
      this.currentVolume = 0;
      this.gainNode.gain.rampTo(0, 0.1);
      return;
    }

    const clampedValue = Math.max(0, Math.min(1, normalizedValue));
    this.currentVolume = clampedValue;

    const volume = clampedValue * 0.5;
    this.gainNode.gain.rampTo(volume, 0.1);
  }

  setPitch(normalizedValue: number | null): void {
    if (!this.oscillator) return;

    if (normalizedValue === null) {
      return;
    }

    const clampedValue = Math.max(0, Math.min(1, normalizedValue));
    this.currentFrequency = this.minFrequency + (clampedValue * (this.maxFrequency - this.minFrequency));

    this.oscillator.frequency.rampTo(this.currentFrequency, 0.1);
  }

  getCurrentFrequency(): number {
    return this.currentFrequency;
  }

  getCurrentVolume(): number {
    return this.currentVolume;
  }

  stop(): void {
    if (this.oscillator && this.isPlaying) {
      this.oscillator.stop();
      this.isPlaying = false;
    }
  }

  destroy(): void {
    this.stop();
    if (this.oscillator) {
      this.oscillator.dispose();
      this.oscillator = null;
    }
    if (this.gainNode) {
      this.gainNode.dispose();
      this.gainNode = null;
    }
  }
}
