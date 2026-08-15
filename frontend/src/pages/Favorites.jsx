import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Heart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import GameCard from "@/components/GameCard";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

export default function Favorites() {
  const { user, ready } = useAuth();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user || user === false) { setLoading(false); return; }
    api.get("/favorites").then(({ data }) => { setGames(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [user, ready]);

  if (ready && (!user || user === false)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <Heart className="w-12 h-12 text-primary mx-auto mb-4" />
        <h1 className="font-head text-2xl font-bold">Favorilerini görmek için giriş yap</h1>
        <p className="text-muted-foreground mt-2 mb-6">Beğendiğin oyunları kaydet, istediğin an tekrar oyna.</p>
        <Button onClick={() => setAuthOpen(true)} data-testid="favorites-login-button" className="font-semibold rounded-full px-6">Giriş Yap</Button>
        <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight mb-6 flex items-center gap-2">
        <Heart className="w-6 h-6 text-primary fill-primary" /> Favorilerim
      </h1>
      {loading ? (
        <div className="grid place-items-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : games.length === 0 ? (
        <p className="text-muted-foreground text-center py-20">Henüz favori oyunun yok. Keşfetmeye başla!</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
          {games.map((g, i) => <GameCard key={g.game_id} game={g} index={i} />)}
        </div>
      )}
    </div>
  );
}
