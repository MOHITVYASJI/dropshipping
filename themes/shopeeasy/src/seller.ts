// "Sell on Shopeeasy": the page where a student applies, lists handmade products, ships orders and sees earnings.
// Everything goes through /api/seller; the buyer's own sign-in is the seller's sign-in.
import { esc, signIn } from './gql'

const root = document.querySelector<HTMLElement>('[data-sell]')
if (root) {
  const rupees = (paise: number) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(paise / 100))
  const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  let tab = 'products'
  let data: any = null

  async function post(body: FormData) {
    const res = await fetch('/api/seller', { method: 'POST', body, credentials: 'same-origin' })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(json.message || 'Something went wrong, please try again')
    return json
  }
  const note = (el: Element | null, text: string, ok = false) => el && Object.assign(el as HTMLElement, { textContent: text, className: ok ? 'fk-sell-msg is-ok' : 'fk-sell-msg' })

  const intro = `<h1 class="fk-h">Sell your art on Shopeeasy</h1>
    <p class="fk-sell-lead">Drawings, paintings, handmade gifts, writing, crafts: list what you make and we bring the buyers. You pack and ship each order yourself, and keep your earnings after a small commission.</p>
    <ol class="fk-sell-steps"><li>Apply with your shop name</li><li>We approve you</li><li>Add products with photos, we check and publish them</li><li>Ship orders, get paid by UPI</li></ol>`

  function applyForm() {
    root!.innerHTML = `${intro}<form class="fk-sell-form" data-apply>
      <label>Shop name<input name="name" maxlength="60" required placeholder="Riya's Sketches"></label>
      <label>Phone / WhatsApp<input name="phone" inputmode="tel" required placeholder="98XXXXXXXX"></label>
      <label>UPI id (for payouts)<input name="upi" placeholder="name@upi"></label>
      <label>About your work<textarea name="bio" maxlength="500" rows="3" placeholder="What do you make?"></textarea></label>
      <button class="btn btn-primary">Apply to sell</button><p data-msg class="fk-sell-msg"></p></form>`
    const f = root!.querySelector<HTMLFormElement>('[data-apply]')!
    f.onsubmit = async (e) => {
      e.preventDefault()
      const fd = new FormData(f)
      fd.set('action', 'apply')
      try {
        await post(fd)
        load()
      } catch (err: any) {
        note(f.querySelector('[data-msg]'), err.message)
      }
    }
  }

  function productsTab() {
    if (!data.products.length) return '<p class="fk-note">No products yet. Add your first one.</p>'
    return data.products
      .map((p: any) => `<div class="fk-sell-row"><div><b>${esc(p.title)}</b><small>Stock: ${p.stock}</small></div>
        ${p.status === 'published' ? `<a class="fk-sell-pill is-ok" href="/products/${esc(p.handle)}">Live</a>` : `<span class="fk-sell-pill">${p.status === 'rejected' ? 'Not approved' : p.status === 'draft' ? 'Hidden' : 'Waiting for approval'}</span>`}</div>`)
      .join('')
  }

  function addTab() {
    return `<form class="fk-sell-form" data-product>
      <label>Product name<input name="title" maxlength="80" required></label>
      <label>Description<textarea name="description" rows="4" maxlength="1500" required placeholder="Size, material, how long it takes to make"></textarea></label>
      <div class="fk-sell-two"><label>Price (₹)<input name="price" type="number" min="1" max="100000" required></label>
      <label>MRP (₹, optional)<input name="mrp" type="number" min="1"></label></div>
      <div class="fk-sell-two"><label>Stock<input name="stock" type="number" min="1" max="999" value="1" required></label>
      <label>Category<select name="collection"><option value="">Choose</option>${data.collections.map((c: any) => `<option value="${esc(c.handle)}">${esc(c.title)}</option>`).join('')}</select></label></div>
      <label>Photos (1 to 4, up to 3 MB each)<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple required></label>
      <button class="btn btn-primary">Submit for approval</button><p data-msg class="fk-sell-msg"></p></form>`
  }

  function ordersTab() {
    if (!data.sales.length) return '<p class="fk-note">No orders yet.</p>'
    return data.sales
      .map((s: any) => {
        const ship = s.shipment
          ? `<span class="fk-sell-pill is-ok">Shipped: ${esc(s.shipment.carrier)} ${esc(s.shipment.tracking)}</span>`
          : s.status === 'canceled'
            ? '<span class="fk-sell-pill">Cancelled</span>'
            : `<form class="fk-sell-ship" data-ship="${esc(s.id)}"><input name="carrier" placeholder="Courier" required><input name="tracking" placeholder="Tracking no." required><button>Mark shipped</button></form>`
        return `<div class="fk-sell-row fk-sell-order"><div><b>${esc(s.title)} × ${s.quantity}</b><small>Order #${esc(s.order ?? '')} · ${day(s.at)} · ${rupees(s.gross)}</small>
          ${s.shipTo ? `<small>Ship to: ${esc(s.shipTo.name)}, ${esc(s.shipTo.address)}${s.shipTo.phone ? ', ' + esc(s.shipTo.phone) : ''}</small>` : ''}</div>${ship}</div>`
      })
      .join('')
  }

  function earningsTab() {
    const e = data.earnings
    return `<div class="fk-sell-stats"><div><small>Sales</small><b>${rupees(e.gross)}</b></div><div><small>Store commission (${data.seller.commissionPercent}%)</small><b>${rupees(e.commission)}</b></div>
      <div><small>Your earnings</small><b>${rupees(e.net)}</b></div><div><small>Paid to you</small><b>${rupees(e.paid)}</b></div><div class="is-main"><small>To be paid</small><b>${rupees(e.balance)}</b></div></div>
      <p class="fk-note">We pay to ${data.seller.upiId ? esc(data.seller.upiId) : 'your UPI id (add it by contacting us)'} after the order is delivered.</p>
      ${data.payouts.map((p: any) => `<div class="fk-sell-row"><div><b>₹${p.rupees} paid</b><small>${day(p.at)}${p.note ? ' · ' + esc(p.note) : ''}</small></div></div>`).join('')}`
  }

  function dashboard() {
    const tabs: [string, string][] = [['products', `Products${data.waiting ? ` (${data.waiting} waiting)` : ''}`], ['add', 'Add product'], ['orders', 'Orders'], ['earnings', 'Earnings']]
    const body = tab === 'add' ? addTab() : tab === 'orders' ? ordersTab() : tab === 'earnings' ? earningsTab() : productsTab()
    root!.innerHTML = `<h1 class="fk-h">${esc(data.seller.name)}</h1>
      <div class="fk-sell-tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'is-on' : ''}">${l}</button>`).join('')}</div>${body}`
    root!.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => (b.onclick = () => ((tab = b.dataset.tab!), dashboard())))
    const pf = root!.querySelector<HTMLFormElement>('[data-product]')
    if (pf)
      pf.onsubmit = async (e) => {
        e.preventDefault()
        const fd = new FormData(pf)
        fd.set('action', 'product')
        const btn = pf.querySelector('button')!
        btn.disabled = true
        try {
          await post(fd)
          tab = 'products'
          await load()
        } catch (err: any) {
          note(pf.querySelector('[data-msg]'), err.message)
          btn.disabled = false
        }
      }
    root!.querySelectorAll<HTMLFormElement>('[data-ship]').forEach((f) => {
      f.onsubmit = async (e) => {
        e.preventDefault()
        const fd = new FormData(f)
        fd.set('action', 'ship')
        fd.set('lineItemId', f.dataset.ship!)
        try {
          await post(fd)
          await load()
        } catch (err: any) {
          alert(err.message)
        }
      }
    })
  }

  async function load() {
    const res = await fetch('/api/seller', { credentials: 'same-origin' })
    if (res.status === 401) {
      root!.innerHTML = `${intro}<button class="btn btn-primary" data-signin>Sign in to start selling</button>`
      root!.querySelector<HTMLElement>('[data-signin]')!.onclick = signIn
      return
    }
    data = await res.json()
    if (!data.seller) return applyForm()
    if (data.seller.status === 'pending') root!.innerHTML = `<h1 class="fk-h">Thanks for applying, ${esc(data.seller.name)}</h1><p class="fk-sell-lead">We are checking your request. You can start adding products as soon as you are approved.</p>`
    else if (data.seller.status !== 'approved') root!.innerHTML = `<h1 class="fk-h">Your seller account is paused</h1><p class="fk-sell-lead">Please contact us on WhatsApp to sort it out.</p>`
    else dashboard()
  }
  load().catch(() => (root!.innerHTML = '<p class="fk-note">Could not load. Please refresh.</p>'))
}
