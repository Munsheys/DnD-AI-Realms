export default function SettingsPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold text-white">Settings</h1>

      <div className="space-y-6">
        {/* Profile Settings */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-slate-200">Profile</h2>
          <p className="text-slate-500">
            Manage your account settings via Clerk.
          </p>
          {/* Clerk Profile Component could go here */}
        </div>

        {/* Preferences */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-slate-200">Preferences</h2>
          <div className="space-y-2">
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                className="rounded border-slate-700 bg-slate-950"
              />
              <span className="text-slate-400">
                Enable Dark Mode (Always On)
              </span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
