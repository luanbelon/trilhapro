import { correctFieldAction } from "@/lib/actions/contests";
import { Button } from "@/components/ui/button";

export function CorrectionForm({
  contestId,
  entity,
  entityId,
  fields,
}: {
  contestId: string;
  entity: string;
  entityId: string;
  fields: Array<{ value: string; label: string }>;
}) {
  return (
    <form action={correctFieldAction.bind(null, contestId)} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="entity" value={entity} />
      <input type="hidden" name="entityId" value={entityId} />
      <select name="field" className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
        {fields.map((field) => (
          <option key={field.value} value={field.value}>
            {field.label}
          </option>
        ))}
      </select>
      <input name="value" className="min-w-60 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
      <Button type="submit" variant="outline">
        Salvar correção
      </Button>
    </form>
  );
}
