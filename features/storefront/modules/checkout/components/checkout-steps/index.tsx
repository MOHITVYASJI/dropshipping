"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { checkoutStep, STEPS } from "./step";

// One step on screen at a time. The others stay mounted (hidden), so what was typed is kept.
export default function CheckoutSteps({ hasAddress, hasShipping, children }: { hasAddress: boolean; hasShipping: boolean; children: React.ReactNode }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const wanted = params.get("step");
  const active = checkoutStep(wanted, hasAddress, hasShipping);
  const index = STEPS.findIndex((s) => s.id === active);
  const panels = React.Children.toArray(children);

  // The panels read ?step themselves, so the address has to say what is shown
  useEffect(() => {
    if (wanted !== active) router.replace(`${pathname}?step=${active}`, { scroll: false });
  }, [wanted, active, pathname, router]);
  // braces: newer Chrome returns a Promise from scrollTo, which React would treat as a clean-up
  useEffect(() => { window.scrollTo(0, 0); }, [active]);

  return (
    <div>
      <ol className="flex items-center mb-6" aria-label="Checkout steps">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex-1" aria-current={i === index ? "step" : undefined}>
            <button
              type="button"
              disabled={i >= index}
              onClick={() => router.push(`${pathname}?step=${s.id}`, { scroll: false })}
              className="w-full flex flex-col items-center gap-1 text-xs"
            >
              <span className={`flex h-7 w-7 items-center justify-center rounded-full font-semibold ${i <= index ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {i < index ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className={i === index ? "font-semibold text-foreground" : "text-muted-foreground"}>{s.label}</span>
            </button>
          </li>
        ))}
      </ol>
      {STEPS.map((s, i) => (
        <div key={s.id} hidden={s.id !== active}>{panels[i]}</div>
      ))}
    </div>
  );
}
