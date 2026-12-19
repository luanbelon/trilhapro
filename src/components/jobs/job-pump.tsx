"use client";

import { useEffect } from "react";

export function JobPump() {
  useEffect(() => {
    const tick = () => {
      void fetch("/api/jobs/pump", { method: "POST" });
    };
    tick();
    const timer = setInterval(tick, 8000);
    return () => clearInterval(timer);
  }, []);
  return null;
}
