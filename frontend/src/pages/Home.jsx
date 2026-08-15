import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { Play, Search, Flame, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import GameCard from "@/components/GameCard";
import { useAuth } from "@/context/AuthContext";
import api, { setToken } from "@/lib/api";

const HERO_IMG = "https://images.unsplash.com/photo-1550745165-9bc0b252726f?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200";

export default function Home() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [games, setGames] = useState([]);
  const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("newest");
  const search = params.get("q") || "";

  useEffect(() => {
    // toast after Discord redirect + refresh session
    if (params.get("auth") === "discord") {
      const t = params.get("token");
      if (t) setToken(t);
      refresh().then((u) => u && toast.success(`Hoş geldin, ${u.name}!`));
      params.delete("auth");
      params.delete("token");
      setParams(params, { replace: true });
    }
    if (params.get("auth_error")) {
      toast.error("Giriş başarısız oldu, tekrar deneyin.");
      params.delete("auth_error");
      setParams(params, { replace: true });
    }
  }, []); // eslint-disable-line

  useEffect(() => {
    setLoading(true);
    const p = new URLSearchParams();
    if (cat !== "all") p.set("category", cat);
    if (search) p.set("search", search);
    p.set("sort", sort);
    api.get(`/games?${p.toString()}`).then(({ data }) => {
      setGames(data);
      setLoading(false);
    });
  }, [cat, sort, search]);

  useEffect(() => {
    api.get("/games/categories").then(({ data }) => setCats(data));
  }, []);

  const featured = useMemo(() => games.find((g) => g.featured) || games[0], [games]);
  const topPicks = useMemo(() => games.filter((g) => g.featured && g !== featured).slice(0, 3), [games, featured]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Hero */}
      {featured && !search && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-10">
          <Link to={`/oyun/${featured.slug}`} data-testid="hero-featured"
            className="group relative lg:col-span-8 overflow-hidden rounded-2xl border border-border min-h-[280px] sm:min-h-[360px] flex items-end p-6 sm:p-8">
            <img src={featured.thumbnail} alt={featured.title}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
            <div className="relative z-10 max-w-lg">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-primary mb-3">
                <Sparkles className="w-3.5 h-3.5" /> Haftanın Oyunu
              </span>
              <h1 className="font-head text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-none">
                {featured.title}
              </h1>
              <p className="text-white/70 mt-3 text-sm sm:text-base line-clamp-2">{featured.description}</p>
              <Button className="mt-5 gap-2 font-semibold rounded-full px-6 h-11 transition-transform group-hover:-translate-y-0.5">
                <Play className="w-4 h-4 fill-current" /> Hemen Oyna
              </Button>
            </div>
          </Link>

          <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="rounded-2xl border border-border bg-card p-5 grid-bg">
              <p className="font-head font-bold text-lg flex items-center gap-2"><Flame className="w-5 h-5 text-amber-500" /> Popüler</p>
              <p className="text-sm text-muted-foreground mt-1">En çok oynanan tarayıcı oyunları burada.</p>
            </div>
            {topPicks.map((g) => (
              <Link key={g.game_id} to={`/oyun/${g.slug}`} data-testid={`top-pick-${g.slug}`}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-2.5 hover:border-primary/50 transition-colors">
                <img src={g.thumbnail} alt={g.title} className="w-16 h-16 rounded-lg object-cover shrink-0" />
                <div className="min-w-0">
                  <p className="font-head font-semibold text-sm truncate">{g.title}</p>
                  <p className="text-xs text-muted-foreground">{g.category}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Mobile search */}
      <form onSubmit={(e) => { e.preventDefault(); }} className="md:hidden relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input value={search} onChange={(e) => setParams({ q: e.target.value })} placeholder="Oyun ara…"
          data-testid="mobile-search-input" className="pl-9 bg-secondary/60 border-transparent" />
      </form>

      {/* Categories */}
      <div className="flex items-center gap-3 overflow-x-auto pb-3 pt-1 scrollbar-none mb-2">
        {["all", ...cats].map((c) => (
          <button key={c} data-testid={`category-${c}`} onClick={() => setCat(c)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
              cat === c ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary/40"
            }`}>
            {c === "all" ? "Tümü" : c}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between mb-5">
        <h2 className="font-head text-xl sm:text-2xl font-bold tracking-tight">
          {search ? `"${search}" için sonuçlar` : cat === "all" ? "Tüm Oyunlar" : cat}
          <span className="text-muted-foreground text-base font-normal ml-2">{games.length}</span>
        </h2>
        <select value={sort} onChange={(e) => setSort(e.target.value)} data-testid="sort-select"
          className="bg-card border border-border rounded-lg px-3 py-2 text-sm font-medium outline-none focus:border-primary">
          <option value="newest">En Yeni</option>
          <option value="popular">En Popüler</option>
          <option value="title">A → Z</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border bg-card overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-muted" />
              <div className="p-3 space-y-2"><div className="h-3 bg-muted rounded w-3/4" /><div className="h-2 bg-muted rounded w-1/2" /></div>
            </div>
          ))}
        </div>
      ) : games.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="font-head text-lg">Oyun bulunamadı</p>
          <p className="text-sm mt-1">Farklı bir kategori veya arama deneyin.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
          {games.map((g, i) => <GameCard key={g.game_id} game={g} index={i} />)}
        </div>
      )}
    </div>
  );
}
