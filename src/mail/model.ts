export const domain = 'mail.com'
export const legacyDomain = 'engliven.example'

export function migrateMailAddresses(text: string) {
  return text.replace(/([a-z0-9_]+)@engliven\.example(?![a-z0-9_-]|\.[a-z0-9])/gi, '$1@' + domain)
}
export const alex = 'alex@' + domain
export const usernamePattern = /^[a-z][a-z0-9_]{2,23}$/
export const folders = ['Inbox', 'Sent', 'Drafts', 'Trash'] as const
export type Folder = typeof folders[number]
export type ActiveFolder = Exclude<Folder, 'Trash'>

export interface Account {
  displayName: string
  username: string
  salt: string
  verifier: string
}

export interface Message {
  id: string
  from: string
  to: string
  subject: string
  body: string
  date: string
  read: boolean
  folder: Folder
  originalFolder?: ActiveFolder
  replyTo?: string
}

export interface MailState {
  account: Account | null
  signedIn: boolean
  onboardingSeen: boolean
  messages: Message[]
}

export function initialMail(): MailState {
  return { account: null, signedIn: false, onboardingSeen: false, messages: [] }
}

export const address = (username: string) => username + '@' + domain

const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')

async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bytes = Uint8Array.from(salt.match(/../g) ?? [], pair => parseInt(pair, 16))
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes, iterations: 600_000 }, key, 256)
  return hex(new Uint8Array(bits))
}

export async function createAccount(mail: MailState, name: string, input: string, password: string, confirmation: string) {
  const username = input.trim().toLowerCase()
  const displayName = name.trim()
  if (username === 'alex' || mail.account?.username === username) throw new Error('That username is already taken.')
  if (mail.account) throw new Error('This game already has a Mail account. Please sign in.')
  if (!displayName || displayName.length > 60) throw new Error('Enter a display name of up to 60 characters.')
  if (!usernamePattern.test(username)) throw new Error('Use 3 to 24 letters, numbers or underscores. Start with a letter.')
  if (password.length < 6 || password.length > 128) throw new Error('Use a game password with 6 to 128 characters.')
  if (password !== confirmation) throw new Error('The passwords do not match.')
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
  return { displayName, username, salt, verifier: await derive(password, salt) }
}

export async function verifyAccount(account: Account | null, input: string, password: string) {
  const username = input.trim().toLowerCase()
  return Boolean(account && password.length >= 6 && password.length <= 128 &&
    (username === account.username || username === address(account.username) || username === account.username + '@' + legacyDomain) &&
    (await derive(password, account.salt)) === account.verifier)
}
