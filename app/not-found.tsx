export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 px-6 py-20 text-center">
      <div className="mx-auto max-w-xl rounded-[2rem] border border-slate-200 bg-white p-10 shadow-sm">
        <h1 className="text-5xl font-bold tracking-tight text-slate-900">404</h1>
        <p className="mt-4 text-lg text-slate-600">Page introuvable.</p>
        <p className="mt-2 text-sm text-slate-500">Vérifiez l'URL ou revenez à la page d'accueil.</p>
        <a href="/" className="mt-8 inline-flex rounded-full bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700">
          Retour à l'accueil
        </a>
      </div>
    </div>
  );
}
