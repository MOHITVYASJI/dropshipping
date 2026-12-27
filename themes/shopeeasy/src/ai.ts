// "Ask AI": the chat that opens from the home page's Bazzimar AI button. Answers come from /api/assistant.
import { esc } from './gql'

const button = document.querySelector<HTMLButtonElement>('[data-ai-open]')
type Card = { handle: string; title: string; image: string; price: string; was: string; off: number }

function build(btn: HTMLButtonElement) {
  const box = document.createElement('div')
  box.className = 'fk-ai'
  box.innerHTML = `<div class="fk-ai-box" role="dialog" aria-label="Ask AI">
    <div class="fk-ai-head"><img src="/images/brand/ai.webp" alt=""><b>Ask AI</b><button type="button" data-ai-close aria-label="Close">×</button></div>
    <div class="fk-ai-log" aria-live="polite"><p class="fk-ai-bot"><b></b></p><div class="fk-ai-chips"></div></div>
    <form class="fk-ai-form"><input name="q" placeholder="Ask AI" aria-label="Ask AI" maxlength="300" autocomplete="off">
      <button type="button" class="fk-mic" data-voice aria-label="Speak your question"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>
      <button class="fk-ai-send" aria-label="Send">➤</button></form></div>`
  document.body.append(box)
  const log = box.querySelector<HTMLElement>('.fk-ai-log')!
  const form = box.querySelector('form')!
  const input = form.querySelector('input')!
  box.querySelector('.fk-ai-bot b')!.textContent = btn.dataset.greeting || 'Hi, how can I help you today?'
  const chips = box.querySelector('.fk-ai-chips')!
  for (const text of (btn.dataset.chips ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const chip = document.createElement('button')
    chip.type = 'button'
    chip.textContent = text + ' ➤'
    chip.onclick = () => ask(text)
    chips.append(chip)
  }

  const asked: string[] = []
  let busy = false
  const add = (tag: string, cls: string, text = '') => {
    const el = document.createElement(tag)
    el.className = cls
    el.textContent = text
    log.append(el)
    el.scrollIntoView({ block: 'nearest' })
    return el
  }

  async function ask(text: string) {
    if (busy || !text.trim()) return
    busy = true
    box.classList.add('talking')
    chips.remove()
    input.value = ''
    const mine = add('div', 'fk-ai-me', text)
    asked.push(text)
    const wait = add('p', 'fk-ai-bot', 'Thinking…')
    try {
      const res = await fetch('/api/assistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: asked.slice(-5) }) })
      if (!res.ok) throw new Error(res.status === 429 ? 'Too many questions at once. Please wait a minute.' : 'Something went wrong. Please try again.')
      const answer: { reply: string; products: Card[] } = await res.json()
      wait.textContent = answer.reply
      if (answer.products.length) {
        const row = add('div', 'fk-ai-cards')
        row.innerHTML = answer.products
          .map((p) => `<div class="fk-ai-card"><a href="/products/${encodeURIComponent(p.handle)}"><img src="${esc(p.image)}" alt="" loading="lazy"><span>${esc(p.title)}</span>
            <small>${p.off ? `↓${p.off}% ` : ''}</small><div>${p.was ? `<s>${esc(p.was)}</s>` : ''}<b>${esc(p.price)}</b></div></a><button type="button">✦ Ask more</button></div>`)
          .join('')
        row.querySelectorAll('button').forEach((b, i) => (b.onclick = () => ask(`Tell me more about ${answer.products[i]!.title}`)))
      }
      mine.scrollIntoView({ block: 'start', behavior: 'smooth' })
    } catch (e) {
      wait.textContent = (e as Error).message
      asked.pop()
    }
    busy = false
  }

  form.onsubmit = (e) => {
    e.preventDefault()
    ask(input.value)
  }
  const close = () => { box.hidden = true; btn.focus() }
  box.addEventListener('click', (e) => { if (e.target === box || (e.target as Element).closest('[data-ai-close]')) close() })
  box.addEventListener('keydown', (e) => e.key === 'Escape' && close())
  return box
}

if (button) {
  let box: HTMLElement | null = null
  button.addEventListener('click', () => {
    box ??= build(button)
    box.hidden = false
    box.querySelector<HTMLButtonElement>('[data-ai-close]')!.focus()
  })
}
