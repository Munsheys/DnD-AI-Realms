export default function CharactersPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
          Character Library
        </h1>
        {/* Helper text */}
      </div>
      <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-12 text-center text-slate-500">
        <p>No characters found. Create one to begin.</p>
      </div>
    </div>
  );
}
