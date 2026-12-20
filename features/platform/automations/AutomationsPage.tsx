"use client";
// Dashboard → Automations: "when this happens, and these conditions hold, wait a while, then do these things".
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TEMPLATES, type Draft } from "./templates";

type Trigger = { label: string; group: string; vars: string[]; config?: { id: string; label: string; default: string | number }[] };
type Rule = Draft & { id: string; enabled: boolean; runCount: number; lastRunAt: string | null };
type Run = { id: string; status: string; detail: string; createdAt: string; automation: { name: string } | null };
type Data = { rules: Rule[]; runs: Run[]; triggers: Record<string, Trigger>; setup: { telegram: boolean; email: boolean; loop: boolean } };

const OPS: [string, string][] = [["eq", "is"], ["neq", "is not"], ["gt", "is more than"], ["gte", "is at least"], ["lt", "is less than"], ["lte", "is at most"], ["contains", "contains"], ["not_contains", "does not contain"]];
const ACTIONS: [string, string][] = [["telegram", "Send a Telegram message to me"], ["email", "Send an email"], ["whatsapp", "WhatsApp message (tap-to-send link)"], ["webhook", "Call a web address (webhook)"], ["product_hide", "Hide the product"], ["product_badge", "Set the product's tag"], ["review_approve", "Approve the review"], ["theme_setting", "Change a theme setting (color, font…)"]];
const box = "w-full rounded-md border bg-background px-2 py-1.5 text-sm";
const blank = (): Draft => ({ name: "", trigger: "order.placed", triggerConfig: {}, conditions: [], actions: [{ type: "telegram", text: "" }], delayMinutes: 0 });

const api = async (body?: object) => {
  const res = await fetch("/api/automations", body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? "Something went wrong");
  return json;
};
const insert = (text: string) => document.execCommand("insertText", false, text);
const linkify = (s: string) => s.split(/(https?:\/\/\S+)/).map((part, i) => (/^https?:/.test(part) ? <a key={i} href={part} target="_blank" rel="noreferrer" className="underline">{part.length > 60 ? part.slice(0, 57) + "…" : part}</a> : part));

export function AutomationsPage() {
  const [d, setD] = useState<Data | null>(null);
  const [edit, setEdit] = useState<{ id?: string; rule: Draft } | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => api().then(setD).catch((e) => setMsg(e.message)), []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  const run = (body: object, then?: () => void) => api(body).then(() => { setMsg(""); then?.(); load(); }).catch((e) => setMsg(e.message));
  if (!d) return <p className="p-6 text-sm">{msg || "Loading…"}</p>;
  const chip = (ok: boolean, label: string) => <span className={"rounded-full px-2 py-0.5 text-xs " + (ok ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800")}>{label}: {ok ? "ready" : "not set up"}</span>;

  return (
    <div className="px-4 pb-10">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => setEdit({ rule: blank() })}><Plus className="mr-1 h-4 w-4" />New automation</Button>
        <Button variant="outline" onClick={() => run({ action: "check" })}>Check now</Button>
        {chip(d.setup.telegram, "Telegram")}{chip(d.setup.email, "Email")}
        <span className="ml-auto text-sm text-red-600">{msg}</span>
      </div>
      <p className="mb-4 max-w-3xl text-xs text-muted-foreground">Automations look for new events every minute while the site is awake. On a free host that sleeps, ask the developer to set AUTOMATION_KEY and ping /api/automations/tick from a free cron service. A new or re-enabled automation only reacts to things that happen after you switch it on.</p>

      {edit ? <Editor key={edit.id ?? "new"} d={d} initial={edit.rule} id={edit.id} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} /> : (
        <>
          {d.rules.length === 0 && (
            <div className="mb-6 rounded-lg border p-4">
              <h3 className="mb-2 font-semibold">Start from a ready-made automation</h3>
              <div className="grid gap-2 md:grid-cols-2">
                {TEMPLATES.map((t) => (
                  <button key={t.title} className="rounded-md border p-3 text-left hover:bg-muted" onClick={() => setEdit({ rule: structuredClone(t.rule) })}>
                    <div className="text-sm font-medium">{t.title}</div><div className="text-xs text-muted-foreground">{t.note}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {d.rules.map((r) => (
            <div key={r.id} className="mb-2 flex flex-wrap items-center gap-3 rounded-lg border p-3">
              <label className="flex items-center gap-2"><input type="checkbox" checked={r.enabled} onChange={(e) => run({ action: "toggle", id: r.id, enabled: e.target.checked })} /><span className="font-medium">{r.name}</span></label>
              <span className="text-xs text-muted-foreground">When: {d.triggers[r.trigger]?.label ?? r.trigger}{r.delayMinutes ? `, after ${r.delayMinutes >= 1440 ? Math.round(r.delayMinutes / 1440) + " day(s)" : r.delayMinutes >= 60 ? Math.round(r.delayMinutes / 60) + " hour(s)" : r.delayMinutes + " min"}` : ""} · ran {r.runCount} times{r.lastRunAt ? `, last ${new Date(r.lastRunAt).toLocaleString()}` : ""}</span>
              <span className="ml-auto flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setEdit({ id: r.id, rule: { name: r.name, trigger: r.trigger, triggerConfig: r.triggerConfig ?? {}, conditions: r.conditions ?? [], actions: r.actions ?? [], delayMinutes: r.delayMinutes ?? 0 } })}>Edit</Button>
                <Button size="sm" variant="outline" onClick={() => confirm(`Delete "${r.name}"?`) && run({ action: "delete", id: r.id })}><Trash2 className="h-4 w-4" /></Button>
              </span>
            </div>
          ))}
          {d.rules.length > 0 && (
            <details className="mt-4"><summary className="cursor-pointer text-sm underline">More ready-made automations</summary>
              <div className="mt-2 grid gap-2 md:grid-cols-2">{TEMPLATES.map((t) => <button key={t.title} className="rounded-md border p-2 text-left text-sm hover:bg-muted" onClick={() => setEdit({ rule: structuredClone(t.rule) })}>{t.title}<span className="block text-xs text-muted-foreground">{t.note}</span></button>)}</div>
            </details>
          )}
          <h3 className="mb-2 mt-8 font-semibold">Recent activity</h3>
          {d.runs.length === 0 ? <p className="text-sm text-muted-foreground">Nothing has run yet.</p> : (
            <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><tbody>
              {d.runs.map((r) => (
                <tr key={r.id} className="border-b align-top last:border-0">
                  <td className="whitespace-nowrap p-2 text-xs">{new Date(r.createdAt).toLocaleString()}</td>
                  <td className="p-2">{r.automation?.name ?? "(deleted)"}</td>
                  <td className="p-2"><span className={"rounded px-1.5 py-0.5 text-xs " + ({ done: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800", skipped: "bg-gray-100 text-gray-700" }[r.status] ?? "bg-blue-100 text-blue-800")}>{r.status}</span></td>
                  <td className="whitespace-pre-wrap p-2 text-xs">{linkify(r.detail)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </>
      )}
    </div>
  );
}

function Editor({ d, initial, id, onClose, onSaved }: { d: Data; initial: Draft; id?: string; onClose: () => void; onSaved: () => void }) {
  const [r, setR] = useState<Draft>(initial);
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<string[] | null>(null);
  const trig = d.triggers[r.trigger]!;
  const unit = r.delayMinutes % 1440 === 0 && r.delayMinutes ? 1440 : r.delayMinutes % 60 === 0 && r.delayMinutes ? 60 : 1;
  const setAction = (i: number, p: object) => setR({ ...r, actions: r.actions.map((a, j) => (j === i ? { ...a, ...p } : a)) });
  const move = (i: number, dir: number) => { const a = [...r.actions], j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setR({ ...r, actions: a }); };
  const field = (a: any, i: number, key: string, label: string, multiline = false, placeholder = "") => (
    <label className="mb-2 block text-sm"><span className="mb-1 block text-xs font-medium">{label}</span>
      {multiline ? <textarea rows={4} className={box} placeholder={placeholder} value={a[key] ?? ""} onChange={(e) => setAction(i, { [key]: e.target.value })} /> : <input className={box} placeholder={placeholder} value={a[key] ?? ""} onChange={(e) => setAction(i, { [key]: e.target.value })} />}
    </label>
  );
  const groups = Object.entries(d.triggers).reduce<Record<string, [string, Trigger][]>>((g, [k, t]) => ((g[t.group] ??= []).push([k, t]), g), {});
  return (
    <div className="max-w-3xl space-y-4">
      <label className="block text-sm"><span className="mb-1 block font-medium">Name</span><input className={box} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="e.g. New order alert" /></label>

      <div className="rounded-lg border p-3">
        <h3 className="mb-2 font-semibold">1. When this happens</h3>
        <select className={box} value={r.trigger} onChange={(e) => setR({ ...r, trigger: e.target.value, triggerConfig: Object.fromEntries((d.triggers[e.target.value]!.config ?? []).map((c) => [c.id, c.default])), conditions: [] })}>
          {Object.entries(groups).map(([g, list]) => <optgroup key={g} label={g}>{list.map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</optgroup>)}
        </select>
        {(trig.config ?? []).map((c) => (
          <label key={c.id} className="mt-2 block text-sm"><span className="mb-1 block text-xs font-medium">{c.label}</span>
            <input className={box} value={r.triggerConfig[c.id] ?? c.default} onChange={(e) => setR({ ...r, triggerConfig: { ...r.triggerConfig, [c.id]: c.id === "time" ? e.target.value : Number(e.target.value) } })} /></label>
        ))}
      </div>

      <div className="rounded-lg border p-3">
        <h3 className="mb-2 font-semibold">2. Only if (optional)</h3>
        {r.conditions.map((c, i) => (
          <div key={i} className="mb-2 grid grid-cols-[1fr_9rem_1fr_auto] gap-2">
            <select className={box} value={c.field} onChange={(e) => setR({ ...r, conditions: r.conditions.map((x, j) => (j === i ? { ...x, field: e.target.value } : x)) })}>
              {!trig.vars.includes(c.field) && <option value={c.field}>{c.field}</option>}{trig.vars.map((v) => <option key={v} value={v}>{v}</option>)}</select>
            <select className={box} value={c.op} onChange={(e) => setR({ ...r, conditions: r.conditions.map((x, j) => (j === i ? { ...x, op: e.target.value } : x)) })}>{OPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <input className={box} value={c.value} onChange={(e) => setR({ ...r, conditions: r.conditions.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
            <button className="rounded p-1 hover:bg-muted" onClick={() => setR({ ...r, conditions: r.conditions.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setR({ ...r, conditions: [...r.conditions, { field: trig.vars[0]!, op: "eq", value: "" }] })}><Plus className="mr-1 h-3.5 w-3.5" />Add condition</Button>
      </div>

      <div className="rounded-lg border p-3">
        <h3 className="mb-2 font-semibold">3. Wait (optional)</h3>
        <div className="flex items-center gap-2 text-sm">
          <input type="number" min={0} className={box + " !w-24"} value={r.delayMinutes / unit} onChange={(e) => setR({ ...r, delayMinutes: Math.round(Number(e.target.value) * unit) })} />
          <select className={box + " !w-32"} value={unit} onChange={(e) => setR({ ...r, delayMinutes: Math.round((r.delayMinutes / unit) * Number(e.target.value)) })}><option value={1}>minutes</option><option value={60}>hours</option><option value={1440}>days</option></select>
          <span className="text-xs text-muted-foreground">after it happens (0 = right away)</span>
        </div>
      </div>

      <div className="rounded-lg border p-3">
        <h3 className="mb-2 font-semibold">4. Then do</h3>
        <p className="mb-2 text-xs text-muted-foreground">Click into a box, then tap a variable to put it in: {trig.vars.map((v) => <button key={v} type="button" onMouseDown={(e) => { e.preventDefault(); insert(`{{${v}}}`); }} className="mr-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] hover:bg-primary/10">{v}</button>)}</p>
        {r.actions.map((a, i) => (
          <div key={i} className="mb-3 rounded-md border p-2">
            <div className="mb-2 flex gap-2">
              <select className={box} value={a.type} onChange={(e) => setR({ ...r, actions: r.actions.map((x, j) => (j === i ? { type: e.target.value } : x)) })}>{ACTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <button className="rounded p-1 hover:bg-muted" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
              <button className="rounded p-1 hover:bg-muted" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
              <button className="rounded p-1 hover:bg-muted" onClick={() => setR({ ...r, actions: r.actions.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
            </div>
            {a.type === "telegram" && field(a, i, "text", "Message", true)}
            {a.type === "email" && <>{field(a, i, "to", "To (customer, admin, or an address)", false, "customer")}{field(a, i, "subject", "Subject")}{field(a, i, "body", "Message", true)}</>}
            {a.type === "whatsapp" && <>{field(a, i, "to", "To (customer, or a phone number)", false, "customer")}{field(a, i, "text", "Message", true)}<p className="text-xs text-muted-foreground">WhatsApp cannot be sent for you for free: you get a link on Telegram and in the activity list below, tap it to send.</p></>}
            {a.type === "webhook" && <>{field(a, i, "url", "Address (https)", false, "https://hooks.zapier.com/…")}<p className="text-xs text-muted-foreground">Receives the event details as JSON. Works with Zapier, Make, n8n, Google Sheets scripts.</p></>}
            {a.type === "product_badge" && field(a, i, "label", "Tag text (empty removes the tag)", false, "Hot deal")}
            {a.type === "theme_setting" && <>{field(a, i, "key", "Setting id", false, "color_primary")}{field(a, i, "value", "New value", false, "#e5303a")}<p className="text-xs text-muted-foreground">Setting ids are in Online store → Customize → Theme settings (colors, fonts…). Goes live right away.</p></>}
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setR({ ...r, actions: [...r.actions, { type: "telegram", text: "" }] })}><Plus className="mr-1 h-3.5 w-3.5" />Add action</Button>
      </div>

      {log && <div className="whitespace-pre-wrap rounded-md border bg-muted p-3 text-xs">{linkify(log.join("\n"))}</div>}
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <div className="flex gap-2">
        <Button onClick={() => api({ action: "save", id, rule: r }).then(onSaved).catch((e) => setMsg(e.message))}>Save</Button>
        <Button variant="outline" onClick={() => api({ action: "test", rule: r }).then((x) => { setMsg(""); setLog(x.log); }).catch((e) => setMsg(e.message))}>Test with sample data</Button>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
      </div>
      <p className="text-xs text-muted-foreground">A test uses made-up order data: customer emails go to you, nothing in the store is changed. New automations start switched off; tick the box on the list to turn one on.</p>
    </div>
  );
}
