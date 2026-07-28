import { trpc } from "@/lib/trpc";
import { AlertTriangle, Shield } from "lucide-react";
import { Link } from "wouter";

export function MVTHeader() {
  const { data: maintenance } = trpc.tickets.maintenanceStatus.useQuery(undefined, {
    refetchInterval: 30_000,
  });

  return (
    <>
      {maintenance?.enabled && (
        <div className="bg-destructive/20 border-b border-destructive/40 px-4 py-2 text-center">
          <div className="flex items-center justify-center gap-2 text-sm">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span className="label-military text-destructive">
              MAINTENANCE MODE
            </span>
            <span className="text-muted-foreground mx-2">|</span>
            <span className="text-foreground/80">{maintenance.message}</span>
          </div>
        </div>
      )}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center group-hover:border-primary/60 transition-colors">
                <Shield className="h-5 w-5 text-primary" />
              </div>
            </div>
            <div>
              <div className="font-display font-bold text-lg text-primary leading-none">
                MVT
              </div>
              <div className="label-military text-muted-foreground text-[10px]">
                Listing Ticketing System
              </div>
            </div>
          </Link>
          <nav className="flex items-center gap-6">
            <Link href="/" className="label-military text-muted-foreground hover:text-primary transition-colors text-xs">
              Portal
            </Link>
            <Link href="/admin" className="label-military text-muted-foreground hover:text-primary transition-colors text-xs">
              Admin
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
