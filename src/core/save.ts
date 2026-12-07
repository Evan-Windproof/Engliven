import { initialState, parseSave, type GameState } from './state'

export class SaveConflictError extends Error {}

export class SaveSystem {
  private database?: Promise<IDBDatabase>
  private snapshot?: string
  private readonly key = location.pathname.replace(/index\.html$/, '')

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
      const request = database.transaction('game').objectStore('game').get(this.key)
      request.onsuccess = () => {
        try {
          this.snapshot = JSON.stringify(request.result)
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
      const store = transaction.objectStore('game')
      const read = store.get(this.key)
      let conflict = false
      const next = JSON.stringify(snapshot)
      transaction.oncomplete = () => {
        this.snapshot = next
        resolve()
      }
      transaction.onabort = () => reject(conflict ? new SaveConflictError() : transaction.error)
      read.onsuccess = () => {
        if (JSON.stringify(read.result) !== this.snapshot) {
          conflict = true
          transaction.abort()
          return
        }
        store.put(snapshot, this.key)
      }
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
