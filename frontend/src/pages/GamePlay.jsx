import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Play, Heart, ThumbsUp, ThumbsDown, Share2, Maximize, Monitor, ArrowLeft, Star, Loader2, Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

export default function GamePlay() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const frameRef = useRef(null);
  const stageRef = useRef(null);

  const [game, setGame] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [theater, setTheater] = useState(false);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");
  const [rating, setRating] = useState(5);
  const [posting, setPosting] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const load = () => api.get(`/games/${slug}`).then(({ data }) => setGame(data));

  useEffect(() => {
    load();
    api.get(`/games/${slug}/comments`).then(({ data }) => setComments(data));
    window.scrollTo(0, 0);
  }, [slug]);

  const requireAuth = () => {
    if (!user || user === false) { setAuthOpen(true); return false; }
    return true;
  };

  const startPlay = () => {
    setPlaying(true);
    api.post(`/games/${slug}/play`).then(() => setGame((g) => g && { ...g, plays: g.plays + 1 }));
  };

  const toggleFav = async () => {
    if (!requireAuth()) return;
    const { data } = await api.post(`/games/${slug}/favorite`);
    setGame((g) => ({ ...g, is_favorite: data.is_favorite }));
    toast.success(data.is_favorite ? "Favorilere eklendi ❤️" : "Favorilerden çıkarıldı");
  };

  const vote = async (v) => {
    if (!requireAuth()) return;
    await api.post(`/games/${slug}/vote?value=${v}`);
    load();
  };

  const share = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Oyun bağlantısı kopyalandı 🔗");
  };

  const fullscreen = () => {
    const el = frameRef.current;
    if (el?.requestFullscreen) el.requestFullscreen();
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!requireAuth()) return;
    setPosting(true);
    try {
      const { data } = await api.post(`/games/${slug}/comments`, { text, rating });
      setComments([data, ...comments]);
      setText("");
      setRating(5);
      load();
      toast.success("Yorumun eklendi!");
    } catch {
      toast.error("Yorum eklenemedi");
    } finally {
      setPosting(false);
    }
  };

  if (!game) {
    return <div className="min-h-[60vh] grid place-items-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className={theater ? "bg-black min-h-screen transition-colors" : ""}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <button onClick={() => navigate(-1)} data-testid="back-button"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Geri
        </button>

        {/* Player */}
        <div ref={stageRef} className="relative w-full aspect-video rounded-2xl border border-border overflow-hidden bg-black shadow-2xl">
          {playing ? (
            <iframe ref={frameRef} src={game.embed_url} title={game.title} data-testid="game-iframe"
              className="w-full h-full" allow="fullscreen; autoplay" />
          ) : (
            <button onClick={startPlay} data-testid="play-button" className="group absolute inset-0 w-full h-full">
              <img src={game.thumbnail} alt={game.title} className="w-full h-full object-cover opacity-60 group-hover:opacity-40 transition-opacity" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <span className="w-20 h-20 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-[0_0_40px_rgba(16,185,129,0.5)] transition-transform group-hover:scale-110">
                  <Play className="w-9 h-9 fill-current ml-1" />
                </span>
                <span className="font-head font-bold text-xl text-white">Oynamak için tıkla</span>
              </div>
            </button>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-card border border-t-0 border-border rounded-b-2xl -mt-0.5">
          <div>
            <h1 className="font-head text-xl sm:text-2xl font-bold tracking-tight">{game.title}</h1>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              {game.category} · {game.plays} oynanma · ⭐ {game.rating || "—"} ({game.rating_count})
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => vote("like")} data-testid="like-button" className="gap-1.5">
              <ThumbsUp className="w-4 h-4" /> {game.likes}
            </Button>
            <Button variant="outline" size="sm" onClick={() => vote("dislike")} data-testid="dislike-button" className="gap-1.5">
              <ThumbsDown className="w-4 h-4" /> {game.dislikes}
            </Button>
            <Button variant={game.is_favorite ? "default" : "outline"} size="sm" onClick={toggleFav} data-testid="favorite-button">
              <Heart className={`w-4 h-4 ${game.is_favorite ? "fill-current" : ""}`} />
            </Button>
            <Button variant="outline" size="sm" onClick={share} data-testid="share-button"><Share2 className="w-4 h-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => setTheater((t) => !t)} data-testid="theater-button"><Monitor className="w-4 h-4" /></Button>
            <Button variant="outline" size="sm" onClick={fullscreen} data-testid="fullscreen-button" disabled={!playing}><Maximize className="w-4 h-4" /></Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="about" className="mt-6">
          <TabsList>
            <TabsTrigger value="about" data-testid="tab-about">Açıklama</TabsTrigger>
            <TabsTrigger value="how" data-testid="tab-how">Nasıl Oynanır</TabsTrigger>
            <TabsTrigger value="comments" data-testid="tab-comments">Yorumlar ({comments.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="about" className="text-sm sm:text-base leading-relaxed text-muted-foreground pt-4">
            {game.description}
          </TabsContent>

          <TabsContent value="how" className="text-sm sm:text-base leading-relaxed text-muted-foreground pt-4">
            {game.how_to_play || "Bilgi eklenmemiş."}
          </TabsContent>

          <TabsContent value="comments" className="pt-4">
            <form onSubmit={submitComment} className="rounded-xl border border-border bg-card p-4 mb-6">
              <div className="flex items-center gap-1 mb-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} data-testid={`rating-star-${n}`} onClick={() => setRating(n)}>
                    <Star className={`w-6 h-6 transition-colors ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                  </button>
                ))}
              </div>
              <Textarea value={text} onChange={(e) => setText(e.target.value)} required data-testid="comment-input"
                placeholder="Bu oyun hakkında ne düşünüyorsun?" className="mb-3 bg-secondary/50 border-border resize-none" />
              <Button type="submit" disabled={posting} data-testid="comment-submit" className="gap-2 font-semibold">
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Yorum Yap
              </Button>
            </form>

            <div className="space-y-4">
              {comments.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">Henüz yorum yok. İlk yorumu sen yap!</p>}
              {comments.map((c) => (
                <div key={c.comment_id} className="flex gap-3" data-testid={`comment-${c.comment_id}`}>
                  <Avatar className="w-9 h-9 border border-border shrink-0">
                    <AvatarImage src={c.user_avatar} />
                    <AvatarFallback className="bg-primary/15 text-primary text-xs font-bold">{c.user_name?.[0]?.toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{c.user_name}</span>
                      <span className="flex items-center gap-0.5 text-amber-400 text-xs">
                        {Array.from({ length: c.rating }).map((_, i) => <Star key={i} className="w-3 h-3 fill-amber-400" />)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5 break-words">{c.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
      <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  );
}
