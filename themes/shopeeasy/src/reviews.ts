// Ratings and reviews on the product page: the approved reviews, and a form for signed-in buyers
// (a new review waits for the admin's approval, Dashboard → Product reviews).
import { esc, gql, signIn } from './gql'
import { getState } from './wishlist'

const box = document.querySelector<HTMLElement>('[data-fk-reviews]')
if (box) {
  const body = box.querySelector<HTMLElement>('[data-fk-reviews-body]')!
  const product = box.dataset.product!

  async function load() {
    const [{ productReviews, count }, state] = await Promise.all([
      gql(
        `query($p:ID!){productReviews(where:{product:{id:{equals:$p}},status:{equals:approved}},orderBy:[{createdAt:desc}],take:200){id rating title comment authorName}
          count: productReviewsCount(where:{product:{id:{equals:$p}},status:{equals:approved}})}`,
        { p: product },
      ).then((d) => ({ productReviews: d.productReviews as any[], count: d.count as number })),
      getState(),
    ])
    // shortcut: the histogram and average use the newest 200 approved reviews, enough until a product has more
    const avg = productReviews.length ? productReviews.reduce((n, r) => n + r.rating, 0) / productReviews.length : 0
    const per = [5, 4, 3, 2, 1].map((s) => productReviews.filter((r) => r.rating === s).length)
    const shown = productReviews.slice(0, 20)
    body.innerHTML = `
      ${count ? `<div class="fk-reviews-sum"><div class="fk-avg"><strong>${avg.toFixed(1)} ★</strong><span>${count} rating${count > 1 ? 's' : ''}</span></div><div class="fk-hist">${per.map((n, i) => `<div><span>${5 - i} ★</span><i><u style="width:${Math.round((n / productReviews.length) * 100)}%"></u></i><small>${n}</small></div>`).join('')}</div></div>` : '<p class="fk-note">No reviews yet. Be the first to rate this product.</p>'}
      ${shown.map((r) => `<div class="fk-review"><span class="fk-rv-badge">${r.rating} ★</span> <b>${esc(r.title)}</b>${r.comment ? `<p>${esc(r.comment)}</p>` : ''}<small>${esc(r.authorName)}</small></div>`).join('')}
      ${
        state.signedIn
          ? `<form class="fk-review-form" data-form>
              <b>Rate this product</b>
              <div class="fk-star-pick" role="radiogroup" aria-label="Your rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
              <input name="title" maxlength="120" placeholder="Headline, e.g. Great quality" required>
              <textarea name="comment" rows="3" maxlength="2000" placeholder="Tell others what you think (optional)"></textarea>
              <button class="fk-submit">Submit review</button>
              <small data-msg></small>
            </form>`
          : '<p class="fk-note"><button type="button" class="fk-submit" style="padding:0 18px;height:42px;border:0;border-radius:10px;background:var(--fk-primary);color:#fff;font-weight:700" data-signin>Sign in to rate this product</button></p>'
      }`
    body.querySelector('[data-signin]')?.addEventListener('click', signIn)
    const form = body.querySelector<HTMLFormElement>('[data-form]')
    if (!form) return
    let rating = 0
    const msg = form.querySelector<HTMLElement>('[data-msg]')!
    form.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-star]')
      if (!b) return
      rating = Number(b.dataset.star)
      form.querySelectorAll<HTMLElement>('[data-star]').forEach((s) => s.classList.toggle('on', Number(s.dataset.star) <= rating))
    })
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      if (!rating) return void (msg.textContent = 'Tap the stars to rate first')
      const data = new FormData(form)
      try {
        await gql('mutation($p:ID!,$r:Int!,$t:String!,$c:String){submitProductReview(productId:$p,rating:$r,title:$t,comment:$c)}', {
          p: product,
          r: rating,
          t: String(data.get('title')),
          c: String(data.get('comment') || ''),
        })
        form.innerHTML = '<p>Thank you! Your review will appear once it is approved.</p>'
      } catch (err) {
        msg.textContent = (err as Error).message
      }
    })
  }
  load().catch(() => (body.innerHTML = ''))
}
