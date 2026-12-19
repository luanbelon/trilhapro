import { isDemoMode } from "@/lib/env";
import { LoginForm } from "@/app/login/login-form";

export default function LoginPage() {
  const demo = isDemoMode();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="card w-full max-w-md p-6">
        <h1 className="text-2xl font-semibold">Entrar no TrilhaPro</h1>
        <p className="mt-2 text-sm text-muted">Ambiente privado para acompanhar editais e trilhas de estudo.</p>
        {demo && (
          <p className="mt-4 rounded-lg bg-warning/10 p-3 text-sm">
            Modo demonstração local. Use a conta configurada em AUTH_EMAIL e AUTH_PASSWORD.
          </p>
        )}
        <LoginForm />
      </div>
    </div>
  );
}
