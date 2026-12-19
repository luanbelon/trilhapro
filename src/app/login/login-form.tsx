"use client";

import { useActionState } from "react";
import { loginAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";

export function LoginForm() {
  const [state, action, pending] = useActionState(
    async (_prev: { error?: string } | undefined, formData: FormData) => loginAction(formData),
    undefined,
  );

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-sm">
        E-mail
        <input name="email" type="email" required className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="block text-sm">
        Senha
        <input name="password" type="password" required className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </Button>
    </form>
  );
}
