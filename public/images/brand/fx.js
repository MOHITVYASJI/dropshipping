// Dark theme, magnetic buttons, card spotlight and particle burst. Loaded in <head> so dark pages never flash white.
;(() => {
  if (location.pathname.startsWith('/dashboard')) return
  const root = document.documentElement
  const saved = () => { try { return localStorage.getItem('bz_theme') } catch { return null } }
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches
  if (saved() === 'dark') root.classList.add('bz-dark')

  // shortcut: dark mode inverts the finished page instead of restyling ~160 colours; give the CSS real dark
  // variables if a colour ever looks wrong. Pictures, the navy header and the footer are flipped back.
  const css = document.createElement('style')
  css.textContent =
    'html.bz-dark{filter:invert(1) hue-rotate(180deg);background:#fff}' +
    // flipped back: pictures and the brand's dark bars (the whole header when it has its own picture)
    'html.bz-dark :where(img,video,canvas,iframe,[style*="background-image"],.fk-header:not(.fk-has-media) .fk-main,.fk-header.fk-has-media,.fk-footer,.bz-keep){filter:invert(1) hue-rotate(180deg)}' +
    'html.bz-dark :is(.fk-main,.fk-header.fk-has-media,.fk-footer,.bz-keep) :is(img,video):not(.fk-header-media){filter:none}' +
    'html.bz-dark .fk-has-media .fk-header-media{filter:brightness(.82)}' +
    '@media(min-width:992px){html.bz-dark .fk-has-media .fk-tabs-bar{filter:invert(1) hue-rotate(180deg)}}' +
    'html.bz-switch::view-transition-old(root),html.bz-switch::view-transition-new(root){animation:none;mix-blend-mode:normal}' +
    (mouse ? '.fk-card::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;opacity:0;transition:opacity .2s;background:radial-gradient(180px circle at var(--mx,50%) var(--my,50%),rgba(242,106,13,.14),transparent 70%)}.fk-card:hover::after{opacity:1}' : '')
  document.head.append(css)

  function toggle(button) {
    const swap = () => {
      const dark = root.classList.toggle('bz-dark')
      try { localStorage.setItem('bz_theme', dark ? 'dark' : 'light') } catch {}
    }
    if (calm() || !document.startViewTransition) return swap()
    // The new theme opens as a circle from the button
    const box = button.getBoundingClientRect()
    const x = box.left + box.width / 2, y = box.top + box.height / 2
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.classList.add('bz-switch')
    const run = document.startViewTransition(swap)
    run.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 450, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' })).catch(() => {})
    run.finished.finally(() => root.classList.remove('bz-switch'))
  }

  function burst(x, y) {
    for (let i = 0; i < 10; i++) {
      const dot = document.createElement('i')
      dot.setAttribute('aria-hidden', 'true')
      dot.style.cssText = `position:fixed;z-index:3000;left:${x - 3}px;top:${y - 3}px;width:6px;height:6px;border-radius:50%;pointer-events:none;background:${i % 2 ? '#f26a0d' : '#e5484d'}`
      root.append(dot)
      const a = (i / 10) * Math.PI * 2, d = 26 + Math.random() * 18
      dot.animate({ translate: ['0 0', `${Math.cos(a) * d}px ${Math.sin(a) * d}px`], scale: [1, 0], opacity: [1, 0] }, { duration: 500, easing: 'ease-out' }).finished.finally(() => dot.remove())
    }
  }

  // capture: read the heart's state before the shop code flips it
  addEventListener('click', (e) => {
    const theme = e.target.closest?.('[data-theme-toggle]')
    if (theme) return toggle(theme)
    const b = e.target.closest?.('[data-wish]:not(.is-on),[data-add-to-cart]')
    if (!b || calm()) return
    const box = b.getBoundingClientRect()
    burst(e.clientX || box.left + box.width / 2, e.clientY || box.top + box.height / 2)
  }, true)

  if (!mouse) return
  let pulled = null
  addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.fk-card')
    if (card) {
      const c = card.getBoundingClientRect()
      card.style.setProperty('--mx', e.clientX - c.left + 'px')
      card.style.setProperty('--my', e.clientY - c.top + 'px')
    }
    if (calm()) return
    // Magnetic: the main buttons lean up to a few pixels towards the pointer
    const b = e.target.closest?.('.fk-btn,[data-testid^="submit-"]') || null
    if (pulled && pulled !== b) pulled.style.translate = ''
    pulled = b
    if (!b) return
    const r = b.getBoundingClientRect()
    const pull = (v) => Math.max(-4, Math.min(4, v * 0.12))
    b.style.translate = `${pull(e.clientX - r.left - r.width / 2)}px ${pull(e.clientY - r.top - r.height / 2)}px`
  }, { passive: true })
})()
