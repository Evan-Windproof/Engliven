export type StoryEvent = { type: 'scene-entered'; scene: 'room' | 'desktop' }

export interface StoryEngine {
  handle(event: StoryEvent): void
}

export interface AudioSystem {
  play(cue: 'computer' | 'window'): void
}

export class DesktopAudio implements AudioSystem {
  private context?: AudioContext

  play(cue: 'computer' | 'window') {
    try {
      const audio = this.context ??= new AudioContext()
      void audio.resume().catch(() => {})
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = cue === 'computer' ? 330 : 520
      gain.gain.setValueAtTime(0.04, audio.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09)
      oscillator.connect(gain).connect(audio.destination)
      oscillator.start()
      oscillator.stop(audio.currentTime + 0.1)
    } catch {
      // Audio is optional on devices that restrict Web Audio.
    }
  }
}
