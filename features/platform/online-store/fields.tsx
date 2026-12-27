"use client";
import { useState } from "react";
// One theme setting as a form control, chosen by the field's type in theme.json.
type Field = { id: string; label: string; info?: string; type: string; options?: { value: string; label: string }[]; min?: number; max?: number; step?: number; unit?: string; default?: any; language?: string; video?: boolean; placeholder?: string; show_if?: string; group?: string };
export type Collections = { handle: string; title: string }[];

/** Sends the file to be compressed and stored; returns a link that never expires */
async function uploadImage(file: File): Promise<string> {
  if (file.size > 40 * 1024 * 1024) throw new Error("Pick a file under 40 MB");
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/theme/media", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => ({}));
  if (!json.url) throw new Error(json.message ?? "Upload failed");
  return json.url;
}

const box = "w-full rounded-md border bg-background px-2 py-1.5 text-sm";

export function SettingField({ field, value, onChange, collections }: { field: Field; value: any; onChange: (v: any) => void; collections: Collections }) {
  const [busy, setBusy] = useState(false);
  const v = value ?? field.default ?? (field.type === "checkbox" ? false : "");
  let control;
  switch (field.type) {
    case "textarea":
    case "code":
      control = <textarea className={box + (field.type === "code" ? " font-mono" : "")} rows={field.type === "code" ? 6 : 3} value={v} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "checkbox":
      control = <input type="checkbox" checked={!!v} onChange={(e) => onChange(e.target.checked)} />;
      break;
    case "color":
      control = (
        <div className="flex items-center gap-2">
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(v) ? v : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded border" />
          <input className={box} value={v} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
      break;
    case "range":
      control = (
        <div className="flex items-center gap-2">
          <input type="range" className="flex-1" min={field.min} max={field.max} step={field.step} value={Number(v)} onChange={(e) => onChange(Number(e.target.value))} />
          <span className="w-16 text-right text-xs tabular-nums">{v}{field.unit}</span>
        </div>
      );
      break;
    case "select":
      control = (
        <select className={box} value={v} onChange={(e) => onChange(e.target.value)}>
          {field.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    case "collection":
      control = (
        <select className={box} value={v} onChange={(e) => onChange(e.target.value)}>
          <option value="">— none —</option>
          {collections.map((c) => <option key={c.handle} value={c.handle}>{c.title}</option>)}
        </select>
      );
      break;
    case "image":
      control = (
        <div>
          {v && (/\.mp4$/.test(v) ? <video src={v} muted loop autoPlay playsInline className="mb-1 h-16 rounded border" /> : <img src={v} alt="" className="mb-1 h-16 rounded border object-contain" />)}
          {v && <button type="button" className="mb-1 ml-2 text-xs text-destructive underline" onClick={(e) => { e.preventDefault(); onChange(""); }}>Remove</button>}
          <div className="flex gap-2">
            <input className={box} placeholder="Paste a link or upload" value={v} onChange={(e) => onChange(e.target.value)} />
            <label className="cursor-pointer whitespace-nowrap rounded-md border px-2 py-1.5 text-sm hover:bg-muted">
              {busy ? "Compressing…" : "Upload"}
              <input type="file" disabled={busy} accept={"image/png,image/jpeg,image/webp,image/gif" + (field.video ? ",video/mp4,video/webm,video/quicktime" : "")} className="hidden" onChange={async (e) => {
                const file = e.target.files?.[0]; e.target.value = "";
                if (!file) return;
                setBusy(true);
                try { onChange(await uploadImage(file)); } catch (err) { alert((err as Error).message); }
                setBusy(false);
              }} />
            </label>
          </div>
        </div>
      );
      break;
    default: // text, url
      control = <input className={box} placeholder={field.placeholder} value={v} onChange={(e) => onChange(e.target.value)} />;
  }
  return (
    <label className="mb-3 block text-sm">
      <span className="mb-1 block font-medium">{field.label}</span>
      {control}
      {field.info && <span className="mt-1 block text-xs text-muted-foreground">{field.info}</span>}
    </label>
  );
}

export function SettingsForm({ fields, values, onChange, collections }: { fields: Field[]; values: Record<string, any>; onChange: (id: string, v: any) => void; collections: Collections }) {
  let group: string | undefined;
  return (
    <>
      {fields.filter((f) => !f.show_if || !!(values[f.show_if] ?? fields.find((x) => x.id === f.show_if)?.default)).map((f) => {
        const heading = f.group !== group ? ((group = f.group), f.group) : null;
        return (
          <div key={f.id}>
            {heading && <h4 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</h4>}
            <SettingField field={f} value={values[f.id]} onChange={(v) => onChange(f.id, v)} collections={collections} />
          </div>
        );
      })}
    </>
  );
}
