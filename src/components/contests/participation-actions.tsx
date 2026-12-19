"use client";

import { decideParticipationAction } from "@/lib/actions/contests";
import { Button } from "@/components/ui/button";

export function ParticipationActions({ contestId }: { contestId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <form action={decideParticipationAction.bind(null, contestId, "INTERESTED")}>
        <Button type="submit">Quero participar</Button>
      </form>
      <form action={decideParticipationAction.bind(null, contestId, "DECIDE_LATER")}>
        <Button type="submit" variant="outline">
          Decidir depois
        </Button>
      </form>
      <form
        action={decideParticipationAction.bind(null, contestId, "NOT_INTERESTED")}
        onSubmit={(event) => {
          if (!confirm("Arquivar este concurso? A trilha não será gerada e os alertas serão interrompidos.")) {
            event.preventDefault();
          }
        }}
      >
        <Button type="submit" variant="danger">
          Não tenho interesse
        </Button>
      </form>
    </div>
  );
}
