export default function BillingPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold text-white">Billing & Subscription</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Free Tier */}
        <div className="rounded-lg border border-slate-700 bg-slate-900 p-6 space-y-4">
          <h3 className="text-xl font-bold text-white">Adventurer</h3>
          <div className="text-2xl font-bold text-indigo-400">
            $0<span className="text-sm text-slate-500">/mo</span>
          </div>
          <ul className="text-slate-400 text-sm space-y-2">
            <li>• Unlimited Solo Campaigns</li>
            <li>• 3 AI Companions</li>
            <li>• Community Discord</li>
          </ul>
          <button className="w-full py-2 border border-slate-600 rounded text-slate-300">
            Current Plan
          </button>
        </div>

        {/* Pro Tier */}
        <div className="rounded-lg border border-indigo-500 bg-slate-900/80 p-6 space-y-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 bg-indigo-600 text-white text-xs px-2 py-1">
            POPULAR
          </div>
          <h3 className="text-xl font-bold text-white">Dungeon Master</h3>
          <div className="text-2xl font-bold text-indigo-400">
            $9<span className="text-sm text-slate-500">/mo</span>
          </div>
          <ul className="text-slate-400 text-sm space-y-2">
            <li>• Host Multiplayer Campaigns</li>
            <li>• Advanced AI Models (GPT-4)</li>
            <li>• Image Generation</li>
          </ul>
          <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold">
            Upgrade
          </button>
        </div>
      </div>
    </div>
  );
}
