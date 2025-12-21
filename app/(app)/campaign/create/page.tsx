"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { createLobbyAction } from "@/lib/actions/lobby";
import { Loader2 } from "lucide-react";

export default function CreateCampaignPage() {
  const [hostName, setHostName] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostName || !campaignName) return;

    setIsLoading(true);
    await createLobbyAction(hostName, campaignName);
    // Redirect happens in action
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-slate-900 border-slate-800 text-white">
        <CardHeader>
          <CardTitle className="text-2xl text-indigo-400">
            Create New Campaign
          </CardTitle>
          <CardDescription className="text-slate-400">
            Start a new multiplayer adventure as the Host.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="hostName">Your Name (Host)</Label>
              <Input
                id="hostName"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Ex. DungeonMaster42"
                className="bg-slate-950 border-slate-700"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="campaignName">Campaign Name</Label>
              <Input
                id="campaignName"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="Ex. The Curse of Strahd"
                className="bg-slate-950 border-slate-700"
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-12"
              disabled={isLoading || !hostName || !campaignName}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Lobby"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
