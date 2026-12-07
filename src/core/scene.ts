import type { SceneId } from './state'

export type Scene = (host: HTMLElement) => void | (() => void)

export class SceneManager {
  private cleanup?: () => void

  constructor(private host: HTMLElement, private scenes: Record<SceneId, Scene>) {}

  show(id: SceneId) {
    this.cleanup?.()
    this.host.replaceChildren()
    this.cleanup = this.scenes[id](this.host) || undefined
  }
}
