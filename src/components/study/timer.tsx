"use client";

import { useEffect, useState } from "react";
import { heartbeatSessionAction, pauseSessionAction, startSessionAction } from "@/lib/actions/study";
import { Button } from "@/components/ui/button";

export function StudyTimer({ topicId, initialSessionId, initialSeconds }: { topicId: string; initialSessionId: string | null; initialSeconds: number }) {
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!sessionId || !running) return;
    const beat = setInterval(() => {
      void heartbeatSessionAction(sessionId, seconds);
    }, 10000);
    return () => clearInterval(beat);
  }, [sessionId, running, seconds]);

  const label = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="flex items-center gap-3">
      <span className="font-mono text-2xl">{label}</span>
      <Button
        type="button"
        onClick={async () => {
          const id = sessionId ?? (await startSessionAction(topicId));
          setSessionId(id);
          setRunning(true);
        }}
      >
        Iniciar
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          if (!sessionId) return;
          await pauseSessionAction(sessionId, seconds);
          setRunning(false);
        }}
      >
        Pausar
      </Button>
    </div>
  );
}
