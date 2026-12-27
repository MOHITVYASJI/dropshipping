export const metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-sm text-muted-foreground">The page may have moved, or the link is wrong.</p>
      <a href="/" className="rounded-md bg-[#0b1f4d] px-5 py-2.5 text-sm font-semibold text-white">Back to the shop</a>
    </main>
  )
}
