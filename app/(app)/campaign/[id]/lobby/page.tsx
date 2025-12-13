export default function CampaignLobbyPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Campaign Lobby</h1>
          <p className="text-slate-400 font-mono text-sm mt-1">
            ID: {params.id}
          </p>
        </div>
        <div className="px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full text-xs font-mono border border-emerald-500/20">
          STATUS: WAITING
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 min-h-[300px]">
            <h2 className="text-lg font-semibold text-slate-300 mb-4">
              Adventurers
            </h2>
            <div className="text-slate-500 italic">
              Waiting for players to join...
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-6 space-y-4">
            <h3 className="font-semibold text-white">Session Control</h3>
            <button
              disabled
              className="w-full py-2 bg-slate-800 text-slate-500 rounded cursor-not-allowed"
            >
              Start Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
