"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCampaign } from "@/lib/db/campaigns";
import { Campaign } from "@/lib/types/game";
import { Loader2 } from "lucide-react";

export default function CreateCampaignPage() {
  const router = useRouter();
  const { user } = useUser();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    theme: "High Fantasy",
    difficulty: "Balanced",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      const campaignData: Omit<Campaign, "id" | "createdAt" | "status"> = {
        hostId: user.id,
        name: formData.name,
        theme: formData.theme as Campaign["theme"],
        difficulty: formData.difficulty as Campaign["difficulty"],
      };

      const id = await createCampaign(campaignData);
      router.push(`/campaign/${id}/lobby`);
    } catch (error) {
      console.error("Failed to create campaign:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <h1 className="text-3xl font-bold text-white">Start New Campaign</h1>

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-slate-800 bg-slate-900/50 p-8 space-y-6"
      >
        <div className="space-y-2">
          <Label htmlFor="name" className="text-slate-200">
            Campaign Name
          </Label>
          <Input
            id="name"
            placeholder="The Tales of..."
            className="bg-slate-950 border-slate-800"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="theme" className="text-slate-200">
              Theme
            </Label>
            <select
              id="theme"
              className="w-full bg-slate-950 border border-slate-800 rounded-md p-2 text-sm text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              value={formData.theme}
              onChange={(e) =>
                setFormData({ ...formData, theme: e.target.value })
              }
            >
              <option value="High Fantasy">High Fantasy</option>
              <option value="Dark Fantasy">Dark Fantasy</option>
              <option value="Sci-Fi">Sci-Fi</option>
              <option value="Cyberpunk">Cyberpunk</option>
              <option value="Horror">Horror</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="difficulty" className="text-slate-200">
              Difficulty
            </Label>
            <select
              id="difficulty"
              className="w-full bg-slate-950 border border-slate-800 rounded-md p-2 text-sm text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              value={formData.difficulty}
              onChange={(e) =>
                setFormData({ ...formData, difficulty: e.target.value })
              }
            >
              <option value="Story">Story</option>
              <option value="Balanced">Balanced</option>
              <option value="Hardcore">Hardcore</option>
            </select>
          </div>
        </div>

        <div className="pt-4">
          <Button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 font-bold"
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Create Campaign
          </Button>
        </div>
      </form>
    </div>
  );
}
