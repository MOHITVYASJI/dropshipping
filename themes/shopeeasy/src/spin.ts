// The spin-wheel offers: the header's wheel opens a dialog; the server draws the winner (/api/theme/spin).
import { esc } from './gql'

const open = document.querySelector<HTMLButtonElement>('[data-spin-open]')
type Offer = { label: string; color: string }

async function init() {
  if (!open) return
  const info: { offers: Offer[]; nextAt: number } = await fetch('/api/theme/spin').then((r) => r.json()).catch(() => ({ offers: [], nextAt: 0 }))
  if (!info.offers.length) return
  open.hidden = false
  let box: HTMLElement | null = null
  const n = info.offers.length
  const arc = 360 / n
  const pt = (deg: number, r: number) => `${(r * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`
  const wheel = `<svg viewBox="-102 -102 204 204" aria-hidden="true"><circle r="101" fill="#111"/>${info.offers
    .map((o, i) => {
      const c = i * arc
      return `<path d="M0 0 L${pt(c - arc / 2, 98)} A98 98 0 0 1 ${pt(c + arc / 2, 98)} Z" fill="${esc(/^#[0-9a-f]{3,8}$/i.test(o.color) ? o.color : '#2874f0')}" stroke="#fff" stroke-width="1.5"/>
        <text transform="${c <= 180 ? `rotate(${c - 90}) translate(88 0)` : `rotate(${c + 90}) translate(-88 0)`}" dy=".35em" text-anchor="${c <= 180 ? 'end' : 'start'}" fill="#fff" font-size="${n > 8 ? 9 : 11}" font-weight="700">${esc(o.label.slice(0, 14))}</text>`
    })
    .join('')}<circle r="9" fill="#fff"/></svg>`

  open.addEventListener('click', () => {
    if (!box) {
      box = document.createElement('div')
      box.className = 'fk-spin'
      box.innerHTML = `<div class="fk-spin-box" role="dialog" aria-label="Spin and win">
        <button type="button" class="fk-spin-close" aria-label="Close">×</button>
        <h2>Spin &amp; Win</h2><p>One spin a day. Win a discount code for checkout.</p>
        <div class="fk-wheel-box">${wheel}</div>
        <button type="button" class="fk-spin-go">${info.nextAt > Date.now() ? 'Come back tomorrow' : 'SPIN'}</button>
        <div class="fk-spin-result" hidden></div></div>`
      document.body.append(box)
      const go = box.querySelector<HTMLButtonElement>('.fk-spin-go')!
      const result = box.querySelector<HTMLElement>('.fk-spin-result')!
      const svg = box.querySelector<SVGElement>('.fk-wheel-box svg')!
      go.disabled = info.nextAt > Date.now()
      box.addEventListener('click', (e) => {
        if (e.target === box || (e.target as Element).closest('.fk-spin-close')) box!.hidden = true
      })
      go.addEventListener('click', async () => {
        go.disabled = true
        const res = await fetch('/api/theme/spin', { method: 'POST' })
        const win = await res.json()
        if (!res.ok) return void ((go.textContent = win.message || 'Try again later'))
        svg.style.transform = `rotate(${360 * 5 - win.index * arc + (Math.random() - 0.5) * arc * 0.5}deg)`
        setTimeout(() => {
          go.textContent = 'Come back tomorrow'
          result.hidden = false
          result.innerHTML = win.code
            ? `You won <b>${esc(win.label)}</b>!<br><code>${esc(win.code)}</code><br><button type="button" class="btn btn-sm btn-outline-success" data-copy>Copy code</button><br><small>Enter it at checkout.</small>`
            : `<b>${esc(win.label)}</b><br>Better luck tomorrow!`
          result.querySelector('[data-copy]')?.addEventListener('click', (e) => {
            navigator.clipboard?.writeText(win.code).catch(() => {})
            ;(e.target as HTMLElement).textContent = 'Copied'
          })
        }, 4400)
      })
    }
    box.hidden = false
  })
}
init()

// Back button inside pages
document.querySelector('[data-back]')?.addEventListener('click', () => (history.length > 1 ? history.back() : (location.href = '/')))
