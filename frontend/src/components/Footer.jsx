import { Gamepad2 } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-border/60 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="grid place-items-center w-8 h-8 rounded-lg bg-primary text-primary-foreground">
            <Gamepad2 className="w-4 h-4" />
          </span>
          <span className="font-head font-bold">Miyotu<span className="text-primary">Games</span></span>
        </div>
        <p className="text-xs text-muted-foreground font-mono">
          © {new Date().getFullYear()} game.miyotu.com — Ücretsiz tarayıcı oyunları
        </p>
      </div>
    </footer>
  );
}
