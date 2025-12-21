"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { PlusCircle, Sword, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { getUserCampaigns } from "@/lib/db/campaigns";
import { Campaign } from "@/lib/types/game";
import { CreateCampaignDialog } from "@/components/dashboard/CreateCampaignDialog";

export default function Dashboard() {
  const { user, isLoaded } = useUser();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCampaigns() {
      if (user) {
        try {
          const data = await getUserCampaigns(user.id);
          setCampaigns(data);
        } catch (error) {
          console.error("Failed to fetch campaigns", error);
        } finally {
          setLoading(false);
        }
      }
    }
    if (isLoaded && user) {
      fetchCampaigns();
    } else if (isLoaded && !user) {
      setLoading(false);
    }
  }, [user, isLoaded]);

  if (!isLoaded || loading)
    return (
      <div className="flex h-full items-center justify-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading Campaigns...
      </div>
    );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Campaigns</h1>
          <p className="text-slate-400 mt-1">
            Manage your adventures and resume your journeys.
          </p>
        </div>
      </div>

      {/* Campaign Gallery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {/* Create New Card (Always First/Last) */}
        <CreateCampaignDialog>
          <div className="group h-full">
            <Card className="h-full bg-slate-900/50 border-slate-800 border-dashed hover:border-indigo-500 hover:bg-indigo-500/5 transition-all cursor-pointer flex items-center justify-center min-h-[200px]">
              <CardContent className="flex flex-col items-center justify-center text-slate-500 group-hover:text-indigo-400 transition-colors">
                <PlusCircle className="w-10 h-10 mb-2" />
                <span className="font-semibold">Create New Campaign</span>
              </CardContent>
            </Card>
          </div>
        </CreateCampaignDialog>

        {/* Existing Campaigns */}
        {campaigns.map((campaign) => (
          <Link key={campaign.id} href={`/campaign/${campaign.id}/lobby`}>
            <Card className="h-full bg-slate-900 border-slate-800 hover:border-indigo-500/50 transition-all cursor-pointer overflow-hidden group">
              <div className="h-24 bg-gradient-to-br from-indigo-900/20 to-slate-900 flex items-center justify-center border-b border-slate-800 group-hover:from-indigo-900/40 transition-colors">
                <Sword className="w-8 h-8 text-indigo-500/50" />
              </div>
              <CardContent className="p-5 space-y-2">
                <h3 className="font-bold text-lg text-slate-200 group-hover:text-white truncate">
                  {campaign.name}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                  <span className="px-2 py-0.5 rounded-full bg-slate-800">
                    {campaign.theme}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-800">
                    {campaign.difficulty}
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {!user && (
        <div className="text-center p-8 border border-yellow-500/20 bg-yellow-500/5 rounded-lg text-yellow-500">
          <p>
            You are playing as Guest. Campaigns will not be saved permanently.
            Sign in to save your progress.
          </p>
        </div>
      )}
    </div>
  );
}
