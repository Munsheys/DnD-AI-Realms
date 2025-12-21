"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserButton, SignedIn, SignedOut } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  Users,
  Dna,
  Sword,
  UserPlus,
} from "lucide-react";
import { CreateCampaignDialog } from "@/components/dashboard/CreateCampaignDialog";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [isMounted, setIsMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const navItems = [
    { name: "My Campaigns", href: "/dashboard", icon: Sword },
    { name: "Characters", href: "/characters", icon: Users },
  ];

  const actionItems = [
    { name: "Start New Campaign", href: "/campaign/create", icon: PlusCircle },
    { name: "Join Party", href: "/campaign/join", icon: UserPlus },
  ];

  // Check if we are in Full Screen mode (Gameplay or Admin World Gen)
  const isFullScreen = pathname?.includes("/play") || pathname?.startsWith("/admin/world-gen");

  if (isFullScreen) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-800 bg-slate-900/95 backdrop-blur hidden md:flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-slate-800">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold text-xl text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            <Dna className="w-6 h-6" />
            <span>D&D AI Realms</span>
          </Link>
        </div>

        <div className="flex-1 flex flex-col gap-1 p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-2">
            Menu
          </div>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.name}
              </Link>
            );
          })}

          <div className="border-t border-slate-800 my-4" />

          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-2">
            Actions
          </div>
          {actionItems.map((item) => {
            const isActive = pathname === item.href;
            const content = (
              <div
                className={`flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.name}
              </div>
            );

            if (item.name === "Start New Campaign") {
              return isMounted ? (
                <CreateCampaignDialog key={item.name}>
                  {content}
                </CreateCampaignDialog>
              ) : (
                <div key={item.name}>{content}</div>
              );
            }

            return (
              <Link key={item.href} href={item.href}>
                {content}
              </Link>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-800">
          {isMounted && (
            <>
              <SignedIn>
                <div className="flex items-center gap-3 px-2 py-2">
                  <UserButton
                    afterSignOutUrl="/"
                    appearance={{
                      elements: {
                        avatarBox:
                          "w-8 h-8 border-2 border-slate-700 hover:border-indigo-500 transition-colors",
                      },
                    }}
                  />
                  <div className="text-sm">
                    <div className="text-slate-200 font-medium">Account</div>
                    <div className="text-xs text-slate-500">
                      Manage Settings
                    </div>
                  </div>
                </div>
              </SignedIn>
              <SignedOut>
                <Link
                  href="/sign-in"
                  className="flex items-center gap-2 w-full px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-sm font-medium transition-colors"
                >
                  <span>Sign In / Sign Up</span>
                </Link>
              </SignedOut>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 md:ml-64 min-h-screen flex flex-col">
        {/* Mobile Header (Visible only on small screens) */}
        <div className="md:hidden h-16 border-b border-slate-800 flex items-center justify-between px-4 bg-slate-900 sticky top-0 z-40">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold text-lg text-indigo-400"
          >
            <Dna className="w-5 h-5" />
            <span>D&D AI Realms</span>
          </Link>
          <UserButton afterSignOutUrl="/" />
        </div>

        <div className="flex-1 p-6 md:p-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
          {children}
        </div>
      </main>
    </div>
  );
}
