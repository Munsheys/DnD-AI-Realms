"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUser } from "@clerk/nextjs";
import { createLobbyAction } from "@/lib/actions/lobby";
import { Loader2, Lock, Type } from "lucide-react";

interface CreateCampaignDialogProps {
  children: React.ReactNode;
}

export function CreateCampaignDialog({ children }: CreateCampaignDialogProps) {
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return; // Allow guest if user is null

    setLoading(true);
    try {
      const username = user?.username || user?.firstName || "Guest";

      console.log("Calling createLobbyAction...");
      await createLobbyAction(username, name, password);
      console.log("Action completed.");
    } catch (error) {
      console.error("Failed to create campaign:", error);
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-indigo-400">
            Start New Adventure
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Create a lobby for your friends. You can configure rules later.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 py-4">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-slate-200">
                Campaign Name <span className="text-red-400">*</span>
              </Label>
              <div className="relative">
                <Type className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <Input
                  id="name"
                  placeholder="The Lost Mines..."
                  className="pl-9 bg-slate-950 border-slate-700 focus:border-indigo-500"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-slate-200">
                Join Password{" "}
                <span className="text-slate-500 text-xs">(Optional)</span>
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <Input
                  id="password"
                  type="password"
                  placeholder="secret-code"
                  className="pl-9 bg-slate-950 border-slate-700 focus:border-indigo-500"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <p className="text-[10px] text-slate-500">
                Players will need this to join. You can leave it blank for open
                access.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="hover:bg-slate-800 text-slate-400"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !name}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Lobby"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
