import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { Gamepad2, Search, Sun, Moon, Heart, User, LogOut, Shield, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";

export default function Header() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [authOpen, setAuthOpen] = useState(false);
  const [q, setQ] = useState("");

  const onSearch = (e) => {
    e.preventDefault();
    navigate(`/?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-4">
        <Link to="/" data-testid="logo-link" className="flex items-center gap-2 shrink-0 group">
          <span className="grid place-items-center w-9 h-9 rounded-xl bg-primary text-primary-foreground shadow-[0_0_20px_rgba(16,185,129,0.4)] transition-transform group-hover:scale-105">
            <Gamepad2 className="w-5 h-5" />
          </span>
          <span className="font-head font-extrabold text-lg tracking-tight hidden sm:block">
            Miyotu<span className="text-primary">Games</span>
          </span>
        </Link>

        <form onSubmit={onSearch} className="flex-1 max-w-md relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            data-testid="search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Oyun ara…"
            className="pl-9 h-10 bg-secondary/60 border-transparent focus-visible:border-primary"
          />
        </form>

        <div className="flex-1 md:hidden" />

        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant="ghost" size="icon" data-testid="theme-toggle-button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="rounded-full">
            {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </Button>

          <Button variant="ghost" size="icon" data-testid="favorites-link" className="rounded-full"
            onClick={() => navigate("/favoriler")}>
            <Heart className="w-5 h-5" />
          </Button>

          {user && user !== false ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button data-testid="user-menu-button" className="ml-1 outline-none">
                  <Avatar className="w-9 h-9 border border-border">
                    <AvatarImage src={user.avatar} />
                    <AvatarFallback className="bg-primary/15 text-primary font-bold">
                      {user.name?.[0]?.toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-semibold truncate">{user.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/profil")} data-testid="menu-profile">
                  <User className="w-4 h-4 mr-2" /> Profilim
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/favoriler")} data-testid="menu-favorites">
                  <Heart className="w-4 h-4 mr-2" /> Favorilerim
                </DropdownMenuItem>
                {user.role === "admin" && (
                  <DropdownMenuItem onClick={() => navigate("/admin")} data-testid="menu-admin">
                    <Shield className="w-4 h-4 mr-2" /> Yönetim Paneli
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} data-testid="menu-logout" className="text-destructive focus:text-destructive">
                  <LogOut className="w-4 h-4 mr-2" /> Çıkış Yap
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button onClick={() => setAuthOpen(true)} data-testid="header-login-button"
              className="ml-1 font-semibold rounded-full px-5 transition-transform hover:-translate-y-0.5">
              Giriş Yap
            </Button>
          )}
        </div>
      </div>
      <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
    </header>
  );
}
