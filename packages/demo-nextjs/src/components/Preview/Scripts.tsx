"use client";

import type { ScriptData } from "@/utils/makeAssets";
import { useEffect, useRef } from "react";

export interface Props {
  scripts: ScriptData[];
}

// Resolves once a src script has run or failed; an inline script runs on insertion.
const insert = ({ attrs, src, code }: ScriptData) =>
  new Promise<void>((resolve) => {
    const script = document.createElement("script");
    Object.entries(attrs).forEach(([name, value]) => script.setAttribute(name, value));

    if (src === undefined) {
      script.text = code ?? "";
    } else {
      // shortcut: a src script of a non-JS type never fires load and stalls the queue; Brizy assets are JS only
      script.onload = script.onerror = () => resolve();
      script.async = false; // fetched in parallel, run in insertion order
      script.src = src;
    }

    document.body.appendChild(script);

    if (src === undefined) {
      resolve();
    }
  });

const isDeferred = ({ src, attrs }: ScriptData) => src !== undefined && "defer" in attrs;

// Brizy preview scripts run only after hydration: at DOMContentLoaded mmenu wraps the children of <body>,
// and doing that while React hydrates the document makes React re-render the page and drop it (BRZ-2712).
export const Scripts = ({ scripts }: Props): null => {
  const started = useRef(false);

  useEffect(() => {
    // Strict Mode runs effects twice in dev; the scripts must run once
    if (started.current) {
      return;
    }
    started.current = true;

    (async () => {
      let pending: Promise<void>[] = [];

      // The parser runs plain scripts in document order and deferred ones after them
      for (const script of [...scripts.filter((s) => !isDeferred(s)), ...scripts.filter(isDeferred)]) {
        // An inline script must run after the src scripts before it
        if (script.src === undefined) {
          await Promise.all(pending);
          pending = [];
        }
        pending.push(insert(script));
      }
      await Promise.all(pending);

      // The bootstraps wait for DOMContentLoaded unless readyState is "complete", and the real event has passed
      document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
    })();
  }, [scripts]);

  return null;
};
