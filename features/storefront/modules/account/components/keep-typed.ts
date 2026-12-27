// React clears a form after its action. A native listener, because React ignores its own events while it does that.
export function keepTyped(form: HTMLFormElement | null) {
  if (!form) return
  const stop = (e: Event) => e.preventDefault()
  form.addEventListener('reset', stop)
  return () => form.removeEventListener('reset', stop)
}
