import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Mail, Shield } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

const PROVIDER_LABEL = { email: "E-posta", google: "Google", discord: "Discord" };

export default function Profile() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ favorites: 0 });

  useEffect(() => {
    if (ready && (!user || user === false)) navigate("/");
  }, [user, ready, navigate]);

  useEffect(() => {
    if (user && user !== false) {
      api.get("/favorites").then(({ data }) => setStats({ favorites: data.length })).catch(() => {});
    }
  }, [user]);

  if (!ready || !user || user === false) {
    return <div className="min-h-[50vh] grid place-items-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 grid-bg">
        <div className="flex items-center gap-5">
          <Avatar className="w-20 h-20 border-2 border-primary/40">
            <AvatarImage src={user.avatar} />
            <AvatarFallback className="bg-primary/15 text-primary text-2xl font-bold">{user.name?.[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="font-head text-2xl font-extrabold tracking-tight">{user.name}</h1>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1"><Mail className="w-3.5 h-3.5" /> {user.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="secondary">{PROVIDER_LABEL[user.provider] || user.provider}</Badge>
              {user.role === "admin" && <Badge className="gap-1"><Shield className="w-3 h-3" /> Yönetici</Badge>}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-5">
        <div className="rounded-xl border border-border bg-card p-5 text-center">
          <p className="font-head text-3xl font-extrabold text-primary">{stats.favorites}</p>
          <p className="text-sm text-muted-foreground mt-1">Favori Oyun</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 text-center">
          <p className="font-head text-3xl font-extrabold text-primary">{PROVIDER_LABEL[user.provider] || "—"}</p>
          <p className="text-sm text-muted-foreground mt-1">Giriş Yöntemi</p>
        </div>
      </div>

      <div className="flex gap-3 mt-6">
        {user.role === "admin" && (
          <Button onClick={() => navigate("/admin")} data-testid="profile-admin-button" variant="outline" className="gap-2">
            <Shield className="w-4 h-4" /> Yönetim Paneli
          </Button>
        )}
        <Button onClick={logout} data-testid="profile-logout-button" variant="destructive">Çıkış Yap</Button>
      </div>
    </div>
  );
}
