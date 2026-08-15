import { Link } from "react-router-dom";
import { Play, Star } from "lucide-react";

export default function GameCard({ game, index = 0 }) {
  return (
    <Link
      to={`/oyun/${game.slug}`}
      data-testid={`game-card-${game.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:border-primary/50 hover:shadow-[0_12px_28px_-8px_rgba(16,185,129,0.35)] animate-float-up"
      style={{ animationDelay: `${Math.min(index * 45, 400)}ms` }}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        <img
          src={game.thumbnail || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='150'%3E%3Crect width='200' height='150' fill='%23262626'/%3E%3Ctext x='50%25' y='50%25' fill='%2310B981' font-size='40' text-anchor='middle' dominant-baseline='middle'%3E%F0%9F%8E%AE%3C/text%3E%3C/svg%3E"}
          alt={game.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        {game.featured && (
          <span className="absolute top-2.5 left-2.5 bg-black/70 backdrop-blur-md text-primary border border-primary/30 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            Öne Çıkan
          </span>
        )}
        {game.rating > 0 && (
          <span className="absolute bottom-2.5 right-2.5 bg-black/80 backdrop-blur-md text-amber-400 text-xs font-semibold px-2 py-0.5 rounded-md flex items-center gap-1">
            <Star className="w-3 h-3 fill-amber-400" /> {game.rating}
          </span>
        )}
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <span className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="w-6 h-6 fill-current ml-0.5" />
          </span>
        </div>
      </div>
      <div className="p-3">
        <h3 className="font-head font-semibold text-sm sm:text-base truncate">{game.title}</h3>
        <p className="text-xs text-muted-foreground mt-0.5">{game.category}</p>
      </div>
    </Link>
  );
}
