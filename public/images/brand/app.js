// "Install the Bazzimar app" after a minute on the site, and the notification opt-in. Loaded by every shop page.
;(() => {
  if (location.pathname.startsWith('/dashboard')) return

  // Every tap answers at once: the button presses in, and a bar runs until the next page is there
  const css = document.createElement('style')
  css.textContent = 'a,button{touch-action:manipulation}a,button,input,select,textarea{transition:translate .15s ease-out,scale .12s,opacity .12s,background-color .2s,border-color .2s}button:not(:disabled):active,a:active{opacity:.7;scale:.97}button:disabled,[aria-busy=true]{cursor:progress}:focus-visible{outline:2px solid #f26a0d;outline-offset:2px}@media(prefers-reduced-motion:reduce){a,button,input,select,textarea{transition:none}button:active,a:active{scale:1}}@media(max-width:991px){body:has(textarea:focus,input:focus:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=file])) :is(.fk-bottom,.fk-ai-btn,.fk-cta){display:none!important}}#bz-bar{position:fixed;top:0;left:0;height:3px;width:0;z-index:3000;background:#f26a0d;pointer-events:none}#bz-bar.on{width:90%;transition:width 8s cubic-bezier(.1,.7,.2,1)}'
  document.head.append(css)
  let timer
  function done() {
    clearInterval(timer)
    document.getElementById('bz-bar')?.remove()
  }
  function working() {
    done()
    const bar = document.createElement('div')
    bar.id = 'bz-bar'
    document.body.append(bar)
    requestAnimationFrame(() => bar.classList.add('on'))
    const from = location.href
    let ticks = 0
    // A full page load removes the bar itself; in-page navigation shows up as a new address
    timer = setInterval(() => { if (location.href !== from || ++ticks > 150) done() }, 100)
  }
  // The photo of the tapped product card carries over to the next page (see fk.css, bz-photo)
  addEventListener('click', (e) => {
    const img = e.target.closest?.('.fk-card')?.querySelector('.fk-card-media img')
    if (!img || document.body.classList.contains('ks-page-product')) return
    document.querySelectorAll('.fk-card-media img').forEach((i) => (i.style.viewTransitionName = ''))
    img.style.viewTransitionName = 'bz-photo'
  }, true)
  addEventListener('click', (e) => {
    const t = e.target.closest?.('a[href]')
    if (!t || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return
    if (t.tagName === 'A') {
      const url = new URL(t.href, location.href)
      if (t.target === '_blank' || t.hasAttribute('download') || url.origin !== location.origin || url.pathname + url.search === location.pathname + location.search) return
    }
    working()
  }, true)
  addEventListener('pageshow', done)

  if (!('serviceWorker' in navigator)) return
  const store = {
    get: (k) => { try { return localStorage.getItem(k) } catch { return null } },
    set: (k, v) => { try { localStorage.setItem(k, v) } catch {} },
  }
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const WAIT = 60000
  const snoozed = (k) => Date.now() - Number(store.get(k) || 0) < 7 * 864e5
  let prompt = null

  const ready = navigator.serviceWorker.register('/images/brand/sw.js', { scope: '/' }).catch(() => null)
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e })
  addEventListener('appinstalled', () => { document.getElementById('bz-app')?.remove(); setTimeout(askNotify, 2000) })

  function card(title, text, action, onAction, key) {
    if (document.getElementById('bz-app')) return
    const el = document.createElement('div')
    el.id = 'bz-app'
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', title)
    el.style.cssText = 'position:fixed;z-index:2000;left:12px;right:12px;bottom:76px;max-width:420px;margin:0 auto;display:flex;gap:12px;align-items:center;padding:12px;border-radius:16px;background:#fff;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.25);font:14px/1.35 system-ui,sans-serif'
    el.innerHTML = '<img src="/api/app-icon/192" alt="" width="48" height="48" style="border-radius:12px"><div style="flex:1"><b style="display:block"></b><span style="color:#555;font-size:13px"></span></div>'
    el.querySelector('b').textContent = title
    el.querySelector('span').textContent = text
    const button = (label, css, run) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = label
      b.style.cssText = 'border:0;border-radius:10px;padding:10px 12px;font-weight:700;cursor:pointer;' + css
      b.onclick = run
      el.append(b)
      return b
    }
    if (action) button(action, 'background:#f26a0d;color:#fff', () => { el.remove(); onAction() })
    button('✕', 'background:transparent;color:#777;padding:6px', () => { store.set(key, Date.now()); el.remove() }).setAttribute('aria-label', 'Close')
    document.body.append(el)
  }

  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

  const atCheckout = () => /\/(checkout|order\/confirmed)/.test(location.pathname)

  async function subscribe() {
    await ready
    const reg = await navigator.serviceWorker.ready
    const { key } = await (await fetch('/api/push')).json()
    if (!key) return
    let sub = await reg.pushManager.getSubscription()
    // The server's key changed: the old subscription can no longer be sent to
    const old = sub?.options.applicationServerKey
    if (old && String(new Uint8Array(old)) !== String(bytes(key))) { await sub.unsubscribe(); sub = null }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })
    const res = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...sub.toJSON(), checkout: /\/checkout/.test(location.pathname) }) })
    if (res.ok) store.set('bz_sub', Date.now())
  }

  function askNotify(title = 'Get offers and updates', text = 'We send a notification when there is a new offer.') {
    if (!('Notification' in window) || !('PushManager' in window) || Notification.permission !== 'default' || snoozed('bz_notify_no')) return
    card(title, text, 'Allow', async () => {
      if ((await Notification.requestPermission()) === 'granted') subscribe().catch(() => {})
      else store.set('bz_notify_no', Date.now())
    }, 'bz_notify_no')
  }

  function offer() {
    if (installed || snoozed('bz_install_no')) return askNotify()
    if (prompt) return card('Get the Bazzimar app', 'Open the shop in one tap from your home screen.', 'Install', () => { prompt.prompt(); prompt = null }, 'bz_install_no')
    // iPhone has no install button for websites; this is the only way
    if (ios) return card('Get the Bazzimar app', 'Tap the Share button, then “Add to Home Screen”.', '', null, 'bz_install_no')
    askNotify()
  }

  // Once a day is enough to keep the stored subscription fresh
  if ('Notification' in window && Notification.permission === 'granted' && Date.now() - Number(store.get('bz_sub') || 0) > 864e5) subscribe().catch(() => {})

  // At checkout and after ordering: ask for order messages, and tie this browser to the order
  let seen = ''
  setInterval(() => {
    if (location.pathname === seen) return
    seen = location.pathname
    if (!atCheckout() || !('Notification' in window)) return
    if (Notification.permission === 'granted') subscribe().catch(() => {})
    else askNotify('Get order updates', 'A reminder if you leave checkout, and a message when your order arrives.')
  }, 1500)

  // The minute counts across the pages of one visit
  let start = Date.now()
  try {
    start = Number(sessionStorage.getItem('bz_start')) || start
    sessionStorage.setItem('bz_start', start)
  } catch {}
  setTimeout(offer, installed ? 5000 : Math.max(3000, start + WAIT - Date.now()))
})()
