import { redirect } from "next/navigation";
import { getSession, isAuthConfigured, pendingMfaRole } from "@/server/auth";
import { adminRoutes } from "@/config/routes";
import { LoginForm } from "@/features/admin/components/LoginForm";
import { Logo } from "@/components/layout/Logo";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getSession();
  if (session) redirect(adminRoutes.root);

  const configured = isAuthConfigured();
  // Mot de passe déjà validé, code pas encore saisi : rester sur le second écran.
  const awaitingCode = configured && (await pendingMfaRole()) !== null;

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>

        <div className="rounded-lg border border-line bg-surface p-6 shadow-[0_18px_48px_-24px_rgba(20,47,61,0.35)]">
          <h1 className="text-h3">Administration</h1>
          <p className="mt-1.5 text-caption text-ink-muted">
            Espace réservé à Locks By Locksee.
          </p>

          {configured ? (
            <LoginForm initialStep={awaitingCode ? "code" : "password"} />
          ) : (
            <div className="mt-5 rounded-md border border-status-pending/25 bg-status-pending-bg px-4 py-3 text-caption text-status-pending">
              L&apos;administration n&apos;est pas encore configurée. Définissez
              <code className="mx-1 font-mono">AUTH_SECRET</code> et
              <code className="mx-1 font-mono">ADMIN_PASSWORD</code>
              dans le fichier <code className="font-mono">.env.local</code>
              (voir <code className="font-mono">.env.example</code>).
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
