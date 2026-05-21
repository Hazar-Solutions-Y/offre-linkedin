import Link from "next/link";
import { isConnected, getConnectedEmail } from "@/lib/gmail";

export const dynamic = "force-dynamic";

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; email?: string; error?: string }>;
}) {
  const params = await searchParams;
  const connected = await isConnected();
  const connectedEmail = connected ? await getConnectedEmail() : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-lg font-semibold tracking-tight">Connexion Gmail</h1>
      <p className="mt-1 text-sm text-stone-400">
        L’app a besoin du scope{" "}
        <code className="rounded bg-stone-900 px-1 font-mono text-stone-300">gmail.readonly</code>{" "}
        pour ingérer tes alertes LinkedIn, Free-Work et emails de recruteurs.
      </p>

      {params.error ? (
        <div className="mt-6 rounded-md border border-rose-500/40 bg-rose-500/5 p-3 text-sm text-rose-200">
          Erreur : {params.error}
        </div>
      ) : null}

      {params.connected === "1" ? (
        <div className="mt-6 rounded-md border border-emerald-500/40 bg-emerald-500/5 p-3 text-sm text-emerald-200">
          Connecté{params.email ? ` (${params.email})` : ""}. Tu peux maintenant{" "}
          <Link href="/" className="underline">
            lancer une sync depuis le dashboard
          </Link>
          .
        </div>
      ) : null}

      <section className="mt-8 flex items-center justify-between gap-4 rounded-lg border border-stone-800 bg-stone-900/40 p-5">
        <div className="text-sm">
          {connected ? (
            <span className="inline-flex items-center gap-2 text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
              Connecté
              {connectedEmail && (
                <span className="font-mono text-xs text-stone-500">{connectedEmail}</span>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden />
              Non connecté
            </span>
          )}
        </div>
        <a
          href="/api/auth/google"
          className="inline-block rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-400 transition-colors"
        >
          {connected ? "Reconnecter" : "Connecter Google"}
        </a>
      </section>

      <section className="mt-8 text-sm text-stone-300">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Premier setup, côté Google Cloud
        </h2>
        <ol className="mt-3 list-decimal space-y-3 pl-5 text-stone-400">
          <li>
            Crée un projet sur{" "}
            <a
              href="https://console.cloud.google.com/"
              target="_blank"
              rel="noreferrer"
              className="text-amber-400 hover:text-amber-300 transition-colors"
            >
              console.cloud.google.com
            </a>
            .
          </li>
          <li>
            Active{" "}
            <span className="font-mono text-stone-200">Gmail API</span> dans{" "}
            <span className="text-stone-300">APIs &amp; Services → Library</span>.
          </li>
          <li>
            Configure l’<span className="text-stone-300">OAuth consent screen</span> en mode{" "}
            <span className="font-mono text-stone-200">External · Testing</span>, ajoute ton
            propre email comme test user, scope{" "}
            <span className="font-mono text-stone-200">.../auth/gmail.readonly</span>.
          </li>
          <li>
            Crée des credentials OAuth 2.0 de type{" "}
            <span className="font-mono text-stone-200">Web application</span>, redirect URI :{" "}
            <span className="font-mono text-stone-200">
              http://localhost:3000/api/auth/google/callback
            </span>
            .
          </li>
          <li>
            Renseigne <span className="font-mono text-stone-200">.env</span> :
            <pre className="mt-2 overflow-x-auto rounded-md border border-stone-800 bg-stone-950 p-3 text-xs leading-relaxed text-stone-300">
{`GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback`}
            </pre>
          </li>
          <li>Redémarre le dev server, puis clique sur Connecter Google ci-dessus.</li>
        </ol>
      </section>
    </div>
  );
}
