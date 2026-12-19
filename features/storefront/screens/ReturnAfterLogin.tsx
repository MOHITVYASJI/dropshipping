"use client";

import { useEffect } from "react";

// The theme storefront sends a signed-out buyer here to sign in and remembers the page in sessionStorage;
// once the dashboard shows (they are signed in), take them back. Only paths on this site are followed.
export function ReturnAfterLogin() {
  useEffect(() => {
    try {
      const back = sessionStorage.getItem("fk_return");
      if (!back) return;
      sessionStorage.removeItem("fk_return");
      if (/^\/(?!\/)/.test(back)) location.replace(back);
    } catch {
      /* storage blocked: stay on the account page */
    }
  }, []);
  return null;
}
