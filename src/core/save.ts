import { initialState, parseSave, type GameState } from './state'

export class SaveSystem {
  private database?: Promise<IDBDatabase>

  private open() {
    this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('engliven', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('game')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Save database is blocked.'))
    })
    return this.database
  }

  async load(): Promise<GameState> {
    const database = await this.open()
    return new Promise((resolve, reject) => {
      const request = database.transaction('game').objectStore('game').get(location.pathname.replace(/index\.html$/, ''))
      request.onsuccess = () => {
        try {
          resolve(request.result === undefined ? initialState() : parseSave(request.result))
        } catch (error) {
          reject(error)
        }
      }
      request.onerror = () => reject(request.error)
    })
  }

  async write(snapshot: GameState): Promise<void> {
    const database = await this.open()
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('game', 'readwrite')
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
      transaction.objectStore('game').put(snapshot, location.pathname.replace(/index\.html$/, ''))
    })
  }

  export(state: GameState) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'engliven-save.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async readFile(file: File) {
    if (file.size > 5 * 1024 * 1024) throw new Error('The save file is too large.')
    try {
      return parseSave(JSON.parse(await file.text()))
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error('The save file is not valid JSON.')
      throw error
    }
  }
}
