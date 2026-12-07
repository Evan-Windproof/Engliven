import { address, alex, type MailState } from '../mail/model'

export const events = [
  'game-started', 'computer-opened', 'account-created', 'signed-in',
  'email-received', 'email-opened', 'email-sent', 'email-replied', 'computer-exited',
] as const

export type EventName = typeof events[number]
export interface StoryEvent {
  type: EventName
  date: string
  messageId?: string
}

export interface StoryState {
  chapter: 'a-new-beginning'
  events: StoryEvent[]
}

export function initialStory(): StoryState {
  return { chapter: 'a-new-beginning', events: [] }
}

const welcome = {
  id: 'alex-welcome',
  from: alex,
  subject: 'Welcome to the neighborhood!',
  body: 'Hi!\n\nWelcome to your new home. I live nearby. There is a supermarket down the street and a café next to it.\n\nI hope to see you soon!\n\nAlex',
}

export class StoryEngine {
  constructor(private story: StoryState, private mail: MailState) {}

  handle(type: EventName, messageId?: string) {
    const once = type === 'game-started' || type === 'account-created' || messageId !== undefined
    if (once && this.story.events.some(event => event.type === type && event.messageId === messageId)) return
    const date = new Date().toISOString()
    this.story.events.push({ type, date, ...(messageId ? { messageId } : {}) })
    if (type === 'account-created' && this.mail.account && !this.mail.messages.some(message => message.id === welcome.id)) {
      this.mail.messages.push({
        ...welcome, to: address(this.mail.account.username), date, read: false, folder: 'Inbox',
      })
      this.handle('email-received', welcome.id)
    }
  }
}
