"use client";
// Dashboard → Online store: customize the theme without code (sections, settings, Draft → Publish), edit the menus and
// edit the theme's Liquid files. The storefront renders the draft in the preview iframe (?shopnex_preview).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsForm, type Collections } from "./fields";

type Section = { id: string; type: string; disabled?: boolean; settings: Record<string, any>; blocks?: Block[] };
type Block = { id: string; type: string; disabled?: boolean; settings: Record<string, any> };
type Doc = { preset?: string; settings: Record<string, any>; pages: Record<string, { sections: Section[] }> };
type MenuItem = { title: string; type: string; handle?: string; url?: string };
type State = {
  themes: { id: string; name: string }[]; themeId: string; enabled: boolean; definition: any; defaults: Doc; document: Doc;
  unpublished: boolean; menus: Record<string, { title: string; items: MenuItem[] }>; files: { path: string; edited: boolean }[];
  collections: Collections; pages: Collections;
};

const rid = () => Math.random().toString(36).slice(2, 7);
const move = <T,>(list: T[], i: number, d: number) => {
  const next = [...list], j = i + d;
  if (j < 0 || j >= next.length) return list;
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
};
const api = async (body?: object, query = "") => {
  const res = await fetch("/api/theme-editor" + query, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? "Something went wrong");
  return json;
};
const input = "w-full rounded-md border bg-background px-2 py-1.5 text-sm";

export function OnlineStoreEditor() {
  const [s, setS] = useState<State | null>(null);
  const [tab, setTab] = useState<"customize" | "navigation" | "code">("customize");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => api().then(setS).catch((e) => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!s) return <p className="p-6 text-sm">{msg || "Loading…"}</p>;
  return (
    <div className="px-4 pb-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(["customize", "navigation", "code"] as const).map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>
            {{ customize: "Customize", navigation: "Navigation", code: "Edit code" }[t]}
          </Button>
        ))}
        <a className="ml-2 text-sm underline" href="/dashboard/content-pages">Pages</a>
        <span className="ml-auto text-sm text-red-600">{msg}</span>
      </div>
      {tab === "customize" && <Customize s={s} reload={load} setMsg={setMsg} />}
      {tab === "navigation" && <Navigation s={s} setMsg={setMsg} reload={load} />}
      {tab === "code" && <Code s={s} setMsg={setMsg} reload={load} />}
    </div>
  );
}

function Customize({ s, reload, setMsg }: { s: State; reload: () => void; setMsg: (m: string) => void }) {
  const def = s.definition;
  const [doc, setDoc] = useState<Doc>(s.document);
  const [page, setPage] = useState("home");
  const [sel, setSel] = useState<string>("settings");
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const first = useRef(true);
  const form = useRef<HTMLDivElement>(null);
  useEffect(() => { form.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [sel]);
  const pages = Object.keys(def.pages).filter((p) => p !== "static");
  const staticPage = "static";
  const previewPath = ({ home: "/", collection: "/collections/all", product: "/products", page: "/pages" } as Record<string, string>)[page] ?? "/";

  // Save the draft shortly after each change, then reload the preview in place
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      api({ action: "draft", document: doc }).then(() => {
        setMsg("");
        frame.current?.contentWindow?.postMessage({ source: "shopnex-theme-editor", type: "reload" }, location.origin);
      }).catch((e) => setMsg(e.message));
    }, 700);
    return () => clearTimeout(t);
  }, [doc, setMsg]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.source !== "shopnex-theme-preview" || e.data.type !== "select") return;
      setSel(e.data.sectionId);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  const sections = doc.pages[page]?.sections ?? [];
  const globals = doc.pages[staticPage]?.sections ?? [];
  const setSections = (p: string, list: Section[]) => setDoc({ ...doc, pages: { ...doc.pages, [p]: { sections: list } } });
  const patch = (p: string, id: string, fn: (x: Section) => Section) => setSections(p, (doc.pages[p]?.sections ?? []).map((x) => (x.id === id ? fn(x) : x)));
  const found = [...sections.map((x) => [page, x] as const), ...globals.map((x) => [staticPage, x] as const)].find(([, x]) => x.id === sel);
  const addable = Object.entries(def.sections as Record<string, any>).filter(([type, d]) => !(def.pages[staticPage]?.sections ?? []).some((x: any) => x.type === type) && !(d.limit && sections.filter((x) => x.type === type).length >= d.limit));

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); setMsg(""); await reload(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <div className="max-h-[78vh] overflow-y-auto rounded-lg border p-3">
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => run(async () => { await api({ action: "draft", document: doc }); await api({ action: "publish" }); frame.current?.contentWindow?.location.reload(); })}>Publish</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(async () => { await api({ action: "discard" }); location.reload(); })}>Discard draft</Button>
          <a className="self-center text-sm underline" href="/" target="_blank" rel="noreferrer">View live</a>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">Changes save to a draft you see on the right. Visitors only see them after Publish.{s.unpublished && " You have unpublished changes."}</p>

        <label className="mb-3 block text-sm">
          <span className="mb-1 block font-medium">Theme</span>
          <select className={input} value={s.themeId} onChange={(e) => confirm("Switch theme? It goes live right away with that theme's default sections and settings.") && run(() => api({ action: "theme", themeId: e.target.value }).then(() => location.reload()))}>
            {s.themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={s.enabled} onChange={(e) => run(() => api({ action: "enable", enabled: e.target.checked }))} /> Theme store is on (off = the built-in store)</label>

        {def.presets && Object.keys(def.presets).length > 0 && (
          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium">Style</span>
            <select className={input} value={doc.preset ?? ""} onChange={(e) => {
              const p = def.presets[e.target.value];
              if (p && confirm("Apply this style? Its colors and fonts replace the current ones.")) setDoc({ ...doc, preset: e.target.value, settings: { ...doc.settings, ...p.settings } });
            }}>
              <option value="">— choose —</option>
              {Object.entries(def.presets as Record<string, any>).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}
            </select>
          </label>
        )}

        <div className="mb-2 flex gap-2">
          <select className={input} value={page} onChange={(e) => { setPage(e.target.value); setSel("settings"); }}>
            {pages.map((p) => <option key={p} value={p}>{p === "home" ? "Home page" : `${p} page`}</option>)}
          </select>
        </div>

        <button className={"mb-2 w-full rounded-md border px-2 py-1.5 text-left text-sm " + (sel === "settings" ? "border-primary bg-primary/5" : "")} onClick={() => setSel("settings")}>Theme settings (colors, fonts, logo…)</button>

        <h4 className="mb-1 mt-3 text-xs font-semibold uppercase text-muted-foreground">Sections</h4>
        {sections.map((x, i) => (
          <Row key={x.id} label={def.sections[x.type]?.name ?? x.type} active={sel === x.id} dim={!!x.disabled} onPick={() => setSel(x.id)}
            onUp={() => setSections(page, move(sections, i, -1))} onDown={() => setSections(page, move(sections, i, 1))}
            onToggle={() => patch(page, x.id, (y) => ({ ...y, disabled: !y.disabled }))}
            onDelete={() => confirm("Remove this section?") && (setSections(page, sections.filter((y) => y.id !== x.id)), setSel("settings"))} />
        ))}
        {sections.length === 0 && <p className="text-xs text-muted-foreground">No sections on this page yet.</p>}
        <div className="mt-2 flex items-center gap-2">
          <Plus className="h-4 w-4" />
          <select className={input} value="" onChange={(e) => { if (e.target.value) { const id = e.target.value + "-" + rid(); setSections(page, [...sections, { id, type: e.target.value, settings: {}, blocks: [] }]); setSel(id); } }}>
            <option value="">Add section…</option>
            {addable.map(([type, d]) => <option key={type} value={type}>{d.name}</option>)}
          </select>
        </div>

        {globals.length > 0 && <>
          <h4 className="mb-1 mt-4 text-xs font-semibold uppercase text-muted-foreground">Header &amp; footer (every page)</h4>
          {globals.map((x) => <Row key={x.id} label={def.sections[x.type]?.name ?? x.type} active={sel === x.id} dim={!!x.disabled} onPick={() => setSel(x.id)} onToggle={() => patch(staticPage, x.id, (y) => ({ ...y, disabled: !y.disabled }))} />)}
        </>}

        <div ref={form} className="mt-4 border-t pt-3">
          {sel === "settings" && <SettingsForm fields={def.settings} values={doc.settings} collections={s.collections} onChange={(id, v) => setDoc({ ...doc, settings: { ...doc.settings, [id]: v } })} />}
          {found && <SectionForm def={def.sections[found[1].type]} section={found[1]} collections={s.collections} onChange={(fn) => patch(found[0], found[1].id, fn)} />}
        </div>
      </div>

      <div>
        <div className="mb-2 flex gap-2">
          <Button size="sm" variant={device === "mobile" ? "default" : "outline"} onClick={() => setDevice("mobile")}>Mobile</Button>
          <Button size="sm" variant={device === "desktop" ? "default" : "outline"} onClick={() => setDevice("desktop")}>Desktop</Button>
        </div>
        <iframe ref={frame} title="Preview" src={`${previewPath}?shopnex_preview=draft`} className={"mx-auto h-[75vh] rounded-lg border bg-white " + (device === "mobile" ? "w-[390px] max-w-full" : "w-full")} />
      </div>
    </div>
  );
}

function Row({ label, active, dim, onPick, onUp, onDown, onToggle, onDelete }: { label: string; active: boolean; dim: boolean; onPick: () => void; onUp?: () => void; onDown?: () => void; onToggle?: () => void; onDelete?: () => void }) {
  const btn = "rounded p-1 hover:bg-muted";
  return (
    <div className={"mb-1 flex items-center gap-1 rounded-md border px-2 py-1 text-sm " + (active ? "border-primary bg-primary/5" : "")}>
      <button className={"flex-1 truncate text-left " + (dim ? "opacity-50 line-through" : "")} onClick={onPick}>{label}</button>
      {onUp && <button className={btn} aria-label="Move up" onClick={onUp}><ArrowUp className="h-3.5 w-3.5" /></button>}
      {onDown && <button className={btn} aria-label="Move down" onClick={onDown}><ArrowDown className="h-3.5 w-3.5" /></button>}
      {onToggle && <button className={btn} aria-label={dim ? "Show" : "Hide"} onClick={onToggle}>{dim ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>}
      {onDelete && <button className={btn} aria-label="Delete" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /></button>}
    </div>
  );
}

function SectionForm({ def, section, collections, onChange }: { def: any; section: Section; collections: Collections; onChange: (fn: (x: Section) => Section) => void }) {
  if (!def) return <p className="text-sm">This section type is not in the theme any more.</p>;
  const blocks = section.blocks ?? [];
  const setBlocks = (list: Block[]) => onChange((x) => ({ ...x, blocks: list }));
  const blockTypes = Object.entries(def.blocks ?? {}) as [string, any][];
  return (
    <>
      <h3 className="mb-2 font-semibold">{def.name}</h3>
      <SettingsForm fields={def.settings} values={section.settings} collections={collections} onChange={(id, v) => onChange((x) => ({ ...x, settings: { ...x.settings, [id]: v } }))} />
      {blockTypes.length > 0 && <h4 className="mb-1 mt-3 text-xs font-semibold uppercase text-muted-foreground">Items</h4>}
      {blocks.map((b, i) => (
        <details key={b.id} className="mb-2 rounded-md border p-2">
          <summary className="flex cursor-pointer items-center gap-1 text-sm">
            <span className={"flex-1 truncate " + (b.disabled ? "opacity-50 line-through" : "")}>{def.blocks?.[b.type]?.name ?? b.type} {i + 1}</span>
            <button className="rounded p-1 hover:bg-muted" onClick={(e) => { e.preventDefault(); setBlocks(move(blocks, i, -1)); }}><ArrowUp className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 hover:bg-muted" onClick={(e) => { e.preventDefault(); setBlocks(move(blocks, i, 1)); }}><ArrowDown className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 hover:bg-muted" onClick={(e) => { e.preventDefault(); setBlocks(blocks.map((y) => (y.id === b.id ? { ...y, disabled: !y.disabled } : y))); }}>{b.disabled ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
            <button className="rounded p-1 hover:bg-muted" onClick={(e) => { e.preventDefault(); setBlocks(blocks.filter((y) => y.id !== b.id)); }}><Trash2 className="h-3.5 w-3.5" /></button>
          </summary>
          <div className="mt-2">
            <SettingsForm fields={def.blocks?.[b.type]?.settings ?? []} values={b.settings} collections={collections} onChange={(id, v) => setBlocks(blocks.map((y) => (y.id === b.id ? { ...y, settings: { ...y.settings, [id]: v } } : y)))} />
          </div>
        </details>
      ))}
      {blockTypes.map(([type, d]) => (
        <Button key={type} size="sm" variant="outline" className="mr-2" disabled={(d.limit && blocks.filter((b) => b.type === type).length >= d.limit) || (def.max_blocks && blocks.length >= def.max_blocks)} onClick={() => setBlocks([...blocks, { id: type + "-" + rid(), type, settings: {} }])}>
          <Plus className="mr-1 h-3.5 w-3.5" />Add {d.name.toLowerCase()}
        </Button>
      ))}
    </>
  );
}

const LINKS = [["frontpage", "Home"], ["catalog", "All products"], ["search", "Search"], ["collection", "Collection"], ["page", "Page"], ["product", "Product (handle)"], ["http", "Web address"]] as const;

function Navigation({ s, setMsg, reload }: { s: State; setMsg: (m: string) => void; reload: () => void }) {
  const defaults = { "main-menu": { title: "Main menu", items: [{ title: "Shop all", type: "catalog" }] }, footer: { title: "Footer", items: ["shipping", "returns", "privacy", "terms"].map((p) => ({ title: p[0]!.toUpperCase() + p.slice(1), type: "http", url: "/policies/" + p })) } };
  const [menus, setMenus] = useState<State["menus"]>({ ...defaults, ...s.menus });
  const set = (h: string, items: MenuItem[]) => setMenus({ ...menus, [h]: { ...menus[h]!, items } });
  const titles: Record<string, string> = { "main-menu": "Category tabs (top of the mobile home page)", footer: "Footer links" };
  return (
    <div className="max-w-3xl">
      {(["main-menu", "footer"] as const).map((h) => (
        <div key={h} className="mb-6 rounded-lg border p-3">
          <h3 className="mb-2 font-semibold">{titles[h]}</h3>
          {h === "main-menu" && <p className="mb-2 text-xs text-muted-foreground">Each link becomes a tab; its icon is picked from the title (Fashion, Mobiles, Home, Beauty, Toys…). Home is always the first tab.</p>}
          {menus[h]!.items.map((it, i) => {
            const items = menus[h]!.items, upd = (p: Partial<MenuItem>) => set(h, items.map((y, j) => (j === i ? { ...y, ...p } : y)));
            return (
              <div key={i} className="mb-2 grid grid-cols-[1fr_9rem_1fr_auto] items-center gap-2">
                <input className={input} placeholder="Title" value={it.title} onChange={(e) => upd({ title: e.target.value })} />
                <select className={input} value={it.type} onChange={(e) => upd({ type: e.target.value, handle: "", url: "" })}>{LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                {it.type === "collection" ? <select className={input} value={it.handle ?? ""} onChange={(e) => upd({ handle: e.target.value })}><option value="">Pick…</option>{s.collections.map((c) => <option key={c.handle} value={c.handle}>{c.title}</option>)}</select>
                  : it.type === "page" ? <select className={input} value={it.handle ?? ""} onChange={(e) => upd({ handle: e.target.value })}><option value="">Pick…</option>{s.pages.map((c) => <option key={c.handle} value={c.handle}>{c.title}</option>)}</select>
                  : it.type === "product" ? <input className={input} placeholder="product-handle" value={it.handle ?? ""} onChange={(e) => upd({ handle: e.target.value })} />
                  : it.type === "http" ? <input className={input} placeholder="/policies/returns or https://…" value={it.url ?? ""} onChange={(e) => upd({ url: e.target.value })} /> : <span />}
                <span className="flex">
                  <button className="rounded p-1 hover:bg-muted" onClick={() => set(h, move(items, i, -1))}><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button className="rounded p-1 hover:bg-muted" onClick={() => set(h, move(items, i, 1))}><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button className="rounded p-1 hover:bg-muted" onClick={() => set(h, items.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></button>
                </span>
              </div>
            );
          })}
          <Button size="sm" variant="outline" onClick={() => set(h, [...menus[h]!.items, { title: "", type: "catalog" }])}><Plus className="mr-1 h-3.5 w-3.5" />Add link</Button>
        </div>
      ))}
      <Button onClick={() => api({ action: "menus", menus }).then(() => { setMsg(""); reload(); alert("Menus saved. They are live now."); }).catch((e) => setMsg(e.message))}>Save menus</Button>
    </div>
  );
}

function Code({ s, setMsg, reload }: { s: State; setMsg: (m: string) => void; reload: () => void }) {
  const [path, setPath] = useState("");
  const [text, setText] = useState("");
  const [original, setOriginal] = useState("");
  const open = async (p: string) => {
    if (text !== original && !confirm("Discard unsaved changes in this file?")) return;
    const f = await api(undefined, `?file=${encodeURIComponent(p)}`).catch((e) => (setMsg(e.message), null));
    if (!f) return;
    setPath(p); setOriginal(f.edited ?? f.original); setText(f.edited ?? f.original); setMsg("");
  };
  const groups = useMemo(() => s.files.reduce<Record<string, State["files"]>>((a, f) => ((a[f.path.split("/")[0]!] ??= []).push(f), a), {}), [s.files]);
  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <div className="max-h-[75vh] overflow-y-auto rounded-lg border p-2 text-sm">
        {Object.entries(groups).map(([g, list]) => (
          <div key={g}>
            <h4 className="mb-1 mt-2 text-xs font-semibold uppercase text-muted-foreground">{g}</h4>
            {list.map((f) => <button key={f.path} onClick={() => open(f.path)} className={"block w-full truncate rounded px-2 py-1 text-left hover:bg-muted " + (path === f.path ? "bg-primary/10" : "")}>{f.path.split("/")[1]}{f.edited && " •"}</button>)}
          </div>
        ))}
      </div>
      <div>
        {!path ? <p className="text-sm text-muted-foreground">Pick a file. Saving puts the change in your draft (see it under Customize); Publish there makes it live. A file with a Liquid error cannot be saved, and if a published file ever fails to render, visitors get the built-in store.</p> : (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <code className="text-sm">{path}</code>
              <Button size="sm" onClick={() => api({ action: "file", path, content: text }).then(() => { setOriginal(text); setMsg(""); reload(); }).catch((e) => setMsg(e.message))}>Save to draft</Button>
              <Button size="sm" variant="outline" onClick={() => confirm("Go back to the theme's original file?") && api({ action: "file", path, reset: true }).then(() => { setPath(""); reload(); }).catch((e) => setMsg(e.message))}>Reset to original</Button>
            </div>
            <textarea spellCheck={false} className="h-[68vh] w-full rounded-md border bg-background p-2 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
          </>
        )}
      </div>
    </div>
  );
}
