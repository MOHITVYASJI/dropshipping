"use client";
// One theme setting as a form control, chosen by the field's type in theme.json.
type Field = { id: string; label: string; info?: string; type: string; options?: { value: string; label: string }[]; min?: number; max?: number; step?: number; unit?: string; default?: any; language?: string; placeholder?: string; show_if?: string; group?: string };
export type Collections = { handle: string; title: string }[];

const box = "w-full rounded-md border bg-background px-2 py-1.5 text-sm";

export function SettingField({ field, value, onChange, collections }: { field: Field; value: any; onChange: (v: any) => void; collections: Collections }) {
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
    default: // text, url, image (shortcut: image is a URL box; upload the file under Files first and paste its link)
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
