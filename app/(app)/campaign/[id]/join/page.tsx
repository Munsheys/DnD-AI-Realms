export default function JoinCampaignPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <div className="max-w-md mx-auto mt-20 space-y-8 text-center">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">Join Campaign</h1>
        <p className="text-slate-400">
          You have been invited to join a campaign.
        </p>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-8 space-y-6">
        <div className="space-y-1">
          <div className="text-xs uppercase text-slate-500 font-bold">
            CAMPAIGN ID
          </div>
          <div className="font-mono text-xl text-indigo-400">{params.id}</div>
        </div>

        <button className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold transition-colors">
          Accept Invitation
        </button>
      </div>
    </div>
  );
}
