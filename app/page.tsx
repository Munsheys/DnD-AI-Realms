import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Users, Sword, Map, Zap, CheckCircle2, Dna } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-indigo-500/30">
      {/* Navigation */}
      <nav className="absolute top-0 w-full z-50 border-b border-white/5 bg-slate-950/50 backdrop-blur-sm">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl text-indigo-400">
            <Dna className="w-6 h-6" />
            <span>D&D AI Realms</span>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <Link
              href="#features"
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              Features
            </Link>
            <Link
              href="#pricing"
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/sign-in"
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              Sign In
            </Link>
            <Link href="/dashboard">
              <Button
                variant="outline"
                className="border-indigo-500/50 text-indigo-300 hover:bg-indigo-950"
              >
                Play as Guest
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900/20 via-slate-950 to-slate-950 pointer-events-none" />

        <div className="container mx-auto px-6 relative z-10 text-center">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 bg-gradient-to-r from-white via-indigo-100 to-indigo-200 bg-clip-text text-transparent">
            Infinite Adventures.
            <br />
            <span className="text-indigo-500">Zero Prep.</span>
          </h1>
          <p className="text-xl md:text-2xl text-slate-400 max-w-3xl mx-auto mb-10 leading-relaxed">
            Experience the next generation of Dungeons & Dragons. Play solo or
            multiplayer with an AI Dungeon Master that adapts to your every
            choice.
          </p>

          <div className="flex flex-col md:flex-row items-center justify-center gap-4">
            <Link href="/dashboard">
              <Button
                size="lg"
                className="h-14 px-8 text-lg bg-indigo-600 hover:bg-indigo-700 shadow-[0_0_30px_-5px_rgba(79,70,229,0.5)] rounded-full"
              >
                Start Solo Adventure
              </Button>
            </Link>
            <Link href="/campaign/create">
              <Button
                size="lg"
                variant="outline"
                className="h-14 px-8 text-lg border-slate-700 hover:bg-slate-800 text-slate-300 rounded-full"
              >
                Host Multiplayer Campaign
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-24 bg-slate-900/50 border-y border-white/5">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16">
            Your Journey Begins Here
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-indigo-500/10 rounded-2xl flex items-center justify-center border border-indigo-500/20">
                <Users className="w-8 h-8 text-indigo-400" />
              </div>
              <h3 className="text-xl font-bold">1. Create Your Hero</h3>
              <p className="text-slate-400 leading-relaxed">
                Design your character's race, class, and backstory. The AI
                integrates your lore instantly.
              </p>
            </div>
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-rose-500/10 rounded-2xl flex items-center justify-center border border-rose-500/20">
                <Sword className="w-8 h-8 text-rose-400" />
              </div>
              <h3 className="text-xl font-bold">2. Choose Your Path</h3>
              <p className="text-slate-400 leading-relaxed">
                Dive into a procedurally generated world or a custom campaign.
                Combat, stealth, or diplomacy?
              </p>
            </div>
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20">
                <Zap className="w-8 h-8 text-emerald-400" />
              </div>
              <h3 className="text-xl font-bold">3. Play Forever</h3>
              <p className="text-slate-400 leading-relaxed">
                The AI DM never tires. Pause and resume anytime. Your saga is
                saved automatically.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="py-24">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-8">
              <h2 className="text-3xl md:text-4xl font-bold">
                Powered by Advanced AI
              </h2>
              <p className="text-lg text-slate-400 leading-relaxed">
                Our custom-tuned AI engine acts as a professional Dungeon
                Master. It handles rules, narration, NPC dialogue, and plot
                twists in real-time.
              </p>
              <ul className="space-y-4">
                {[
                  "Dynamic World Building",
                  "Context-Aware NPC Interactions",
                  "Automatic Stat Tracking",
                  "Visual Scene Generation (Coming Soon)",
                ].map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-3 text-slate-300"
                  >
                    <CheckCircle2 className="w-5 h-5 text-indigo-500" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              {/* Abstract UI Mockup */}
              <div className="absolute inset-0 bg-indigo-500/20 blur-3xl rounded-full" />
              <div className="relative bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-2xl">
                <div className="flex items-center gap-4 mb-6 border-b border-slate-800 pb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <div className="space-y-4 font-mono text-sm">
                  <div className="text-slate-500">AI Dungeon Master</div>
                  <div className="text-indigo-300">
                    You enter the ancient crypt. The air is cold and smells of
                    decay. Shadows dance on the walls as your torch flickers.
                    Suddenly, a skeletal figure rises from the dust...
                  </div>
                  <div className="text-slate-500 mt-4">What do you do?</div>
                  <div className="grid grid-cols-1 gap-2">
                    <div className="p-3 bg-slate-800 rounded border border-slate-700 text-slate-300">
                      1. Attack with Sword
                    </div>
                    <div className="p-3 bg-slate-800 rounded border border-slate-700 text-slate-300">
                      2. Cast Fireball
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section
        id="pricing"
        className="py-24 bg-slate-900/50 border-y border-white/5"
      >
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Choose Your Destiny
          </h2>
          <p className="text-slate-400 mb-16">
            Start for free. Upgrade for multiplayer.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <div className="p-8 rounded-2xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors">
              <h3 className="text-2xl font-bold mb-2">Adventurer</h3>
              <div className="text-4xl font-bold mb-6">Free</div>
              <ul className="space-y-4 text-left mb-8">
                <li className="flex items-center gap-2 text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-indigo-500" /> Unlimited
                  Solo Campaigns
                </li>
                <li className="flex items-center gap-2 text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-indigo-500" /> 2 AI
                  Companions
                </li>
                <li className="flex items-center gap-2 text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-indigo-500" /> Standard
                  AI Model
                </li>
              </ul>
              <Link href="/dashboard">
                <Button className="w-full bg-slate-800 hover:bg-slate-700 text-white">
                  Play Now
                </Button>
              </Link>
            </div>

            <div className="p-8 rounded-2xl bg-slate-900 border border-indigo-500/50 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-indigo-600 text-xs px-3 py-1 font-bold rounded-bl-lg">
                POPULAR
              </div>
              <h3 className="text-2xl font-bold mb-2">Dungeon Master</h3>
              <div className="text-4xl font-bold mb-6">
                $9
                <span className="text-lg text-slate-500 font-normal">/mo</span>
              </div>
              <ul className="space-y-4 text-left mb-8">
                <li className="flex items-center gap-2 text-white">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400" /> Host
                  Multiplayer Games
                </li>
                <li className="flex items-center gap-2 text-white">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400" /> Custom
                  World Settings
                </li>
                <li className="flex items-center gap-2 text-white">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400" /> Superior
                  AI Model (GPT-4)
                </li>
              </ul>
              <Link href="/sign-up">
                <Button className="w-full bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20">
                  Start Free Trial
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/5 text-center text-slate-500">
        <div className="container mx-auto px-6">
          <div className="flex items-center justify-center gap-2 mb-4 font-bold text-slate-300">
            <Dna className="w-5 h-5" />
            <span>D&D AI Realms</span>
          </div>
          <p className="mb-6">Built for adventurers, by adventurers.</p>
          <div className="flex justify-center gap-6 text-sm">
            <Link href="#" className="hover:text-white">
              Privacy
            </Link>
            <Link href="#" className="hover:text-white">
              Terms
            </Link>
            <Link href="#" className="hover:text-white">
              Twitter
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
