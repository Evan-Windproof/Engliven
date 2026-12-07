import type { AppContext } from '../desktop/apps'
import { button, element } from '../ui'
import { address, alex, createAccount, domain, folders, verifyAccount, type Folder, type Message } from './model'

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
const name = (email: string) => email === alex ? 'Alex' : email

function field(label: string, maxLength: number, type = 'text') {
  const wrapper = element('label', 'mail-field', label)
  const input = element('input')
  input.type = type
  input.maxLength = maxLength
  wrapper.append(input)
  return { wrapper, input }
}

export function renderMail(host: HTMLElement, context: AppContext) {
  const mail = context.state.mail
  let folder: Folder = 'Inbox'

  function changed(message?: string) {
    void context.save().then(saved => {
      if (saved && message) context.notify(message)
    })
  }

  function auth(mode: 'Sign up' | 'Sign in') {
    const signingUp = mode === 'Sign up'
    const form = element('form', 'mail-auth')
    const display = field('Display name', 60)
    display.input.placeholder = 'e.g. Sam'
    const username = field(signingUp ? 'Username' : 'Username or virtual email', 80)
    username.input.placeholder = 'e.g. sam'
    username.input.autocomplete = 'username'
    username.input.autocapitalize = 'none'
    username.input.spellcheck = false
    const password = field('Password', 128, 'password')
    password.input.autocomplete = signingUp ? 'new-password' : 'current-password'
    const confirmation = field('Confirm password', 128, 'password')
    confirmation.input.autocomplete = 'new-password'
    const submit = element('button', 'standard', signingUp ? 'Create account' : 'Sign in')
    submit.type = 'submit'
    const switchMode = button(signingUp ? 'Sign in' : 'Sign up', () => auth(signingUp ? 'Sign in' : 'Sign up'), 'standard')
    const error = element('p', 'mail-error')
    error.setAttribute('role', 'alert')
    const actions = element('div', 'mail-actions')
    actions.append(submit, switchMode)
    form.append(element('h2', '', mode))
    if (signingUp) form.append(display.wrapper)
    form.append(username.wrapper)
    if (signingUp) form.append(element('p', 'mail-help', 'Your in-game address ends in @' + domain + '.'))
    form.append(password.wrapper)
    if (signingUp) form.append(confirmation.wrapper)
    form.append(element('p', 'mail-help', 'Virtual Mail stays inside the game. Use a fictional password.'), actions, error)
    form.addEventListener('submit', async event => {
      event.preventDefault()
      submit.disabled = true
      switchMode.disabled = true
      error.textContent = ''
      try {
        if (signingUp) {
          const account = await createAccount(mail, display.input.value, username.input.value, password.input.value, confirmation.input.value)
          if (!form.isConnected) return
          mail.account = account
          mail.onboardingSeen = true
          context.story.handle('account-created')
        } else {
          const verified = await verifyAccount(mail.account, username.input.value, password.input.value)
          if (!form.isConnected) return
          if (!verified) throw new Error('The username or password is incorrect.')
        }
        mail.signedIn = true
        context.story.handle('signed-in')
        folder = 'Inbox'
        list()
        changed(signingUp ? 'Account created. New email from Alex.' : 'Signed in.')
      } catch (failure) {
        error.textContent = failure instanceof Error ? failure.message : 'Mail could not sign you in.'
      } finally {
        submit.disabled = false
        switchMode.disabled = false
      }
    })
    host.replaceChildren(form)
    username.input.focus()
  }

  function shell(content: HTMLElement) {
    const layout = element('div', 'app-layout mail-layout')
    const sidebar = element('nav', 'app-sidebar')
    sidebar.setAttribute('aria-label', 'Mail folders')
    sidebar.append(button('+ Compose', () => compose(), 'new-note'))
    for (const item of folders) {
      const entry = button(item, () => { folder = item; list() })
      entry.setAttribute('aria-pressed', String(folder === item))
      sidebar.append(entry)
    }
    const header = element('header', 'mail-header')
    header.append(element('span', '', address(mail.account!.username)), button('Sign out', () => {
      mail.signedIn = false
      auth('Sign in')
      changed('Signed out.')
    }, 'standard'))
    const pane = element('div', 'mail-pane')
    pane.append(header, content)
    layout.append(sidebar, pane)
    host.replaceChildren(layout)
  }

  function list() {
    const content = element('div', 'app-content')
    content.append(element('h2', '', folder))
    const messages = mail.messages.filter(message => message.folder === folder)
      .sort((first, second) => second.date.localeCompare(first.date))
    if (!messages.length) content.append(element('p', 'mail-help', 'This folder is empty.'))
    for (const message of messages) {
      const unread = folder === 'Inbox' && !message.read
      const row = button('', () => {
        if (message.folder === 'Drafts') compose(message, message)
        else open(message)
      }, 'mail-row' + (unread ? ' unread' : ''))
      const label = message.subject || '(No subject)'
      row.setAttribute('aria-label', unread ? 'Unread: ' + label : label)
      row.append(element('strong', '', label),
        element('span', '', (folder === 'Inbox' ? name(message.from) : name(message.to)) + ' · ' + dateFormat.format(new Date(message.date))))
      content.append(row)
    }
    shell(content)
  }

  function open(message: Message) {
    const previousLength = context.state.story.events.length
    context.story.handle('email-opened', message.id)
    if (!message.read || previousLength !== context.state.story.events.length) {
      message.read = true
      changed()
    }
    details(message)
  }

  function details(message: Message) {
    const content = element('div', 'app-content')
    const actions = element('div', 'mail-actions')
    actions.append(button('‹ Back', list, 'standard'))
    if (message.folder === 'Trash') {
      actions.append(button('Restore', () => {
        message.folder = message.originalFolder!
        delete message.originalFolder
        list()
        changed('Email restored.')
      }, 'standard'))
    } else {
      const from = message.folder === 'Sent' ? message.to : message.from
      actions.append(button('Reply', () => compose({ to: from, subject: /^(re:)/i.test(message.subject) ? message.subject : 'Re: ' + message.subject, replyTo: message.id }), 'standard'),
        button('Forward', () => compose({
          subject: /^(fwd:)/i.test(message.subject) ? message.subject : 'Fwd: ' + message.subject,
          body: '\n\n--- Forwarded message ---\nFrom: ' + message.from + '\nTo: ' + message.to + '\n\n' + message.body,
        }), 'standard'),
        button(message.read ? 'Mark as unread' : 'Mark as read', () => {
          message.read = !message.read
          details(message)
          changed()
        }, 'standard'),
        button('Delete', () => moveToTrash(message), 'standard'))
    }
    content.append(actions, element('h2', '', message.subject || '(No subject)'),
      element('div', 'mail-meta', 'From: ' + name(message.from) + '  ·  To: ' + name(message.to)),
      element('div', 'mail-meta', dateFormat.format(new Date(message.date))),
      element('pre', 'file-text', message.body))
    shell(content)
  }

  function moveToTrash(message: Message) {
    if (message.folder === 'Trash') return
    message.originalFolder = message.folder
    message.folder = 'Trash'
    list()
    changed('Moved to Trash.')
  }

  function compose(seed: Partial<Message> = {}, draft?: Message) {
    const form = element('form', 'app-content mail-compose')
    const to = field('To', 120)
    to.input.placeholder = alex
    to.input.value = seed.to ?? ''
    const subject = field('Subject', 160)
    subject.input.value = seed.subject ?? ''
    const body = element('textarea')
    body.maxLength = 12000
    body.value = seed.body ?? ''
    const bodyLabel = element('label', 'mail-field', 'Message')
    bodyLabel.append(body)
    const error = element('p', 'mail-error')
    error.setAttribute('role', 'alert')
    const send = element('button', 'standard', 'Send')
    send.type = 'submit'
    const actions = element('div', 'mail-actions')
    function snapshot(destination: 'Sent' | 'Drafts'): Message {
      return {
        id: draft?.id ?? crypto.randomUUID(), from: address(mail.account!.username),
        to: to.input.value.trim().toLowerCase(), subject: subject.input.value.trim(), body: body.value,
        date: new Date().toISOString(), read: true, folder: destination,
        ...(seed.replyTo ? { replyTo: seed.replyTo } : {}),
      }
    }
    function store(message: Message) {
      if (draft) Object.assign(draft, message)
      else mail.messages.push(message)
    }
    actions.append(send, button('Save draft', () => {
      store(snapshot('Drafts'))
      folder = 'Drafts'
      list()
      changed('Draft saved.')
    }, 'standard'), button('Discard', () => {
      if (draft) moveToTrash(draft)
      else list()
    }, 'standard'))
    if (draft) actions.append(button('Delete', () => moveToTrash(draft), 'standard'))
    form.append(element('h2', '', 'Compose'), to.wrapper, subject.wrapper, bodyLabel, actions, error)
    form.addEventListener('submit', event => {
      event.preventDefault()
      const message = snapshot('Sent')
      if (message.to !== alex && message.to !== message.from) {
        error.textContent = 'That virtual address could not be found.'
        context.notify('Delivery failed.')
        return
      }
      store(message)
      context.story.handle('email-sent', message.id)
      if (message.replyTo) context.story.handle('email-replied', message.id)
      if (message.to === message.from) {
        const received = { ...message, id: crypto.randomUUID(), read: false, folder: 'Inbox' as const }
        mail.messages.push(received)
        context.story.handle('email-received', received.id)
      }
      folder = 'Sent'
      list()
      changed(message.to === message.from ? 'Email sent. New email in Inbox.' : 'Email sent.')
    })
    shell(form)
    if (seed.to) body.focus()
    else to.input.focus()
  }

  if (mail.account && mail.signedIn) list()
  else auth(mail.account ? 'Sign in' : 'Sign up')
}
