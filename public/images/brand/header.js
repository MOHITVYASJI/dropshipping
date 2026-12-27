// Shop header: smaller while scrolling, words typed into the search box, and search by voice.
;(() => {
  const header = document.querySelector('.fk-header')
  if (header) {
    // Two different points, so the header's own change of height cannot flip it back and forth
    const onScroll = () => {
      if (scrollY > 110) header.classList.add('fk-compact')
      else if (scrollY < 8) header.classList.remove('fk-compact')
    }
    addEventListener('scroll', onScroll, { passive: true })
    onScroll()
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-orb]')) document.querySelector('[data-spin-open]')?.click()
  })

  // Typing placeholder
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let word = 0, at = 0, step = 1
    const tick = () => {
      let wait = 90
      for (const input of document.querySelectorAll('form[role="search"] input[name="q"]')) {
        const words = (input.form.dataset.words || 'T-shirts, Coffee mugs, Gifts, Phone accessories, Home decor').split(',').map((w) => w.trim()).filter(Boolean)
        if (!words.length || input.value || document.activeElement === input) continue
        input.placeholder = 'Search for ' + words[word % words.length].slice(0, at)
        if (at >= words[word % words.length].length) { step = -1; wait = 1400 }
      }
      at += step
      if (at < 0) { at = 0; step = 1; word++ }
      setTimeout(tick, step < 0 && wait === 90 ? 45 : wait)
    }
    setTimeout(tick, 2000)
  }

  // Voice search: only where the browser can do it (the button stays hidden elsewhere)
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Recognition) return
  document.documentElement.classList.add('bz-voice')
  let listening = null
  document.addEventListener('click', (e) => {
    const button = e.target.closest?.('[data-voice]')
    if (!button) return
    if (listening) return listening.stop()
    const input = button.closest('form').querySelector('input[name="q"]')
    const rec = (listening = new Recognition())
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.onresult = (ev) => {
      input.value = Array.from(ev.results, (r) => r[0].transcript).join('').replace(/\.$/, '')
      if (ev.results[ev.results.length - 1].isFinal && input.value.trim()) input.form.requestSubmit()
    }
    rec.onerror = (ev) => {
      input.value = ''
      input.placeholder = ev.error === 'not-allowed' ? 'Allow the microphone to search by voice' : 'Did not catch that, try again'
    }
    rec.onend = () => { listening = null; button.classList.remove('listening') }
    button.classList.add('listening')
    input.value = ''
    input.placeholder = 'Listening…'
    input.focus()
    rec.start()
  })
})()
