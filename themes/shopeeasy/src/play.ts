// Play: one reel per screen. Only the reel on screen holds a player, so a long feed stays light.
import { compact, esc, gql, signIn } from './gql'
import { getState } from './wishlist'

const root = document.querySelector<HTMLElement>('[data-play]')
if (root) {
  const reels = [...root.querySelectorAll<HTMLElement>('[data-reel]')]
  const sheet = root.querySelector<HTMLElement>('[data-sheet]')!
  const list = sheet.querySelector<HTMLElement>('[data-sheet-list]')!
  let openId = ''

  const WATCHED = 'fk_watched'
  const watched = (): string[] => {
    try {
      return JSON.parse(localStorage.getItem(WATCHED) || '[]')
    } catch {
      return []
    }
  }

  // "Replay": the reels this visitor has watched, newest first, copied from the grid's tiles
  function replayRow() {
    const tiles = watched().flatMap((id) => {
      const t = document.querySelector(`[data-tile="${CSS.escape(id)}"]`)?.cloneNode(true) as HTMLElement | undefined
      if (!t) return []
      t.removeAttribute('data-tile')
      t.insertAdjacentHTML('beforeend', '<span class="fk-again">Replay</span>')
      return [t]
    })
    const row = document.querySelector<HTMLElement>('[data-replay]')!
    row.querySelector('[data-replay-list]')!.replaceChildren(...tiles)
    row.hidden = !tiles.length
  }

  function mount(r: HTMLElement) {
    try {
      localStorage.setItem(WATCHED, JSON.stringify([r.dataset.reel!, ...watched().filter((id) => id !== r.dataset.reel)].slice(0, 12)))
    } catch {
      /* private mode: no Replay row */
    }
    const media = r.querySelector<HTMLElement>('.fk-reel-media')!
    if (media.firstElementChild) return
    const src = r.dataset.src!
    if (r.dataset.kind === 'video') {
      const v = document.createElement('video')
      Object.assign(v, { src, muted: true, loop: true, playsInline: true, controls: true, autoplay: true })
      media.append(v)
      v.play().catch(() => {})
    } else {
      const f = document.createElement('iframe')
      // YouTube and Facebook start muted by themselves; Instagram's player only starts when the visitor taps it
      f.src = r.dataset.kind === 'youtube' ? `${src}&autoplay=1&mute=1` : r.dataset.kind === 'facebook' ? `${src}&autoplay=true&muted=true` : src
      f.allow = 'autoplay; encrypted-media; picture-in-picture; clipboard-write'
      f.allowFullscreen = true
      f.title = r.dataset.title || 'Video'
      media.append(f)
    }
  }
  const unmount = (r: HTMLElement) => r.querySelector('.fk-reel-media')!.replaceChildren()

  // Only the reel on screen holds a player; the others keep their cover image.
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        reels.forEach((r) => (r === e.target ? mount(r) : unmount(r)))
      }
    },
    { root, threshold: 0.6 },
  )
  reels.forEach((r) => seen.observe(r))

  // The full-screen player follows the address (#r-<id>), so the phone's back button closes it.
  let opened = false
  function show() {
    const reel = reels.find((r) => `#${r.id}` === location.hash)
    root!.hidden = !reel
    document.body.classList.toggle('fk-watching', !!reel)
    if (reel) {
      reel.scrollIntoView()
      mount(reel)
    } else {
      reels.forEach(unmount)
      sheet.hidden = true
      replayRow()
    }
  }
  addEventListener('hashchange', () => {
    opened = true
    show()
  })
  root.querySelector('[data-play-close]')!.addEventListener('click', () => {
    if (opened) return history.back()
    history.replaceState(null, '', location.pathname)
    show()
  })
  show()

  // hearts the visitor already gave
  getState().then((s) => s.liked.forEach((id) => root.querySelector(`[data-reel="${CSS.escape(id)}"] [data-like]`)?.classList.add('is-on')))

  const signedIn = async () => {
    if ((await getState()).signedIn) return true
    signIn()
    return false
  }

  root.addEventListener('click', async (e) => {
    const t = e.target as Element
    const reel = t.closest<HTMLElement>('[data-reel]')
    if (t.closest('[data-sheet-close]') || t === sheet) return void (sheet.hidden = true)
    if (!reel) return
    const id = reel.dataset.reel!
    if (t.closest('[data-like]')) {
      if (!(await signedIn())) return
      const b = reel.querySelector<HTMLElement>('[data-like]')!
      b.classList.toggle('is-on')
      try {
        const { toggleReelLike } = await gql('mutation($r:ID!){toggleReelLike(reelId:$r)}', { r: id })
        b.classList.toggle('is-on', toggleReelLike.liked)
        b.querySelector('[data-like-count]')!.textContent = compact(toggleReelLike.count)
      } catch {
        b.classList.toggle('is-on')
      }
    } else if (t.closest('[data-share]')) {
      const url = `${location.origin}/play#r-${id}`
      const label = reel.querySelector('[data-share] span')!
      if (navigator.share) navigator.share({ title: reel.dataset.title, url }).catch(() => {})
      else {
        await navigator.clipboard?.writeText(url).catch(() => {})
        label.textContent = 'Copied'
        setTimeout(() => (label.textContent = 'Share'), 1500)
      }
    } else if (t.closest('[data-comments]')) {
      openId = id
      sheet.hidden = false
      list.innerHTML = '<p>Loading…</p>'
      const { reelComments } = await gql('query($r:ID!){reelComments(where:{reel:{id:{equals:$r}}},orderBy:[{createdAt:desc}],take:40){id text authorName}}', { r: id })
      list.innerHTML = reelComments.length ? reelComments.map((c: any) => `<p><b>${esc(c.authorName)}</b>${esc(c.text)}</p>`).join('') : '<p>Be the first to comment.</p>'
    }
  })

  sheet.querySelector<HTMLFormElement>('[data-sheet-form]')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const text = String(new FormData(form).get('text') ?? '').trim()
    if (!text || !(await signedIn())) return
    try {
      const { addReelComment } = await gql('mutation($r:ID!,$t:String!){addReelComment(reelId:$r,text:$t)}', { r: openId, t: text })
      list.querySelector('p:only-child:not(:has(b))')?.remove()
      list.insertAdjacentHTML('afterbegin', `<p><b>${esc(addReelComment.authorName)}</b>${esc(addReelComment.text)}</p>`)
      form.reset()
      const count = root.querySelector(`[data-reel="${CSS.escape(openId)}"] [data-comment-count]`)!
      count.textContent = compact((Number(count.textContent!.replace(/\D/g, '')) || 0) + 1)
    } catch (err) {
      alert((err as Error).message)
    }
  })
}
