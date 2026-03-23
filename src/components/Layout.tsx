import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, FilePlus, FileText, Droplets } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/daily-entry", label: "Entry", icon: FilePlus },
  { path: "/reports", label: "Reports", icon: FileText },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  return (
    <div className="flex flex-col min-h-screen bg-background md:flex-row">
      {/* Desktop Sidebar - hidden on mobile */}
      <aside className="hidden md:flex w-64 flex-col bg-sidebar text-sidebar-foreground flex-shrink-0">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-sidebar-border">
          <Droplets className="h-7 w-7 text-sidebar-primary" />
          <div>
            <h1 className="text-sm font-bold leading-tight text-sidebar-foreground">Tube Well Water</h1>
            <p className="text-xs text-sidebar-foreground/60">Management System</p>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <item.icon className="h-4.5 w-4.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col min-h-0">
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center gap-2 bg-sidebar text-sidebar-foreground px-4 py-3 safe-top">
          <Droplets className="h-5 w-5 text-sidebar-primary" />
          <span className="font-bold text-sm">Tube Well Water</span>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto pb-20 md:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-sidebar border-t border-sidebar-border safe-bottom z-50">
          <div className="flex justify-around items-center h-16">
            {navItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors active:scale-95",
                    active
                      ? "text-sidebar-primary"
                      : "text-sidebar-foreground/50"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="text-[10px] font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
