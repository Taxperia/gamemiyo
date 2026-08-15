import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2, Shield, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription,
  AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/context/AuthContext";
import api, { formatError } from "@/lib/api";

const EMPTY = { title: "", category: "", description: "", how_to_play: "", thumbnail: "", embed_url: "", featured: false };

export default function Admin() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [delId, setDelId] = useState(null);

  useEffect(() => {
    if (ready && (!user || user === false || user.role !== "admin")) navigate("/");
  }, [user, ready, navigate]);

  const load = () => api.get("/games?sort=title").then(({ data }) => { setGames(data); setLoading(false); });
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (g) => {
    setEditing(g);
    setForm({ title: g.title, category: g.category, description: g.description, how_to_play: g.how_to_play,
      thumbnail: g.thumbnail, embed_url: g.embed_url, featured: g.featured });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) await api.put(`/admin/games/${editing.game_id}`, form);
      else await api.post("/admin/games", form);
      toast.success(editing ? "Oyun güncellendi" : "Oyun eklendi");
      setOpen(false);
      load();
    } catch (err) {
      toast.error(formatError(err.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    try {
      await api.delete(`/admin/games/${delId}`);
      toast.success("Oyun silindi");
      setDelId(null);
      load();
    } catch (err) {
      toast.error(formatError(err.response?.data?.detail));
    }
  };

  if (!ready || !user || user.role !== "admin") {
    return <div className="min-h-[50vh] grid place-items-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-head text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
          <Shield className="w-6 h-6 text-primary" /> Yönetim Paneli
        </h1>
        <Button onClick={openNew} data-testid="admin-add-game" className="gap-2 font-semibold"><Plus className="w-4 h-4" /> Oyun Ekle</Button>
      </div>

      {loading ? (
        <div className="grid place-items-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50 text-muted-foreground">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">Oyun</th>
                  <th className="text-left font-semibold px-4 py-3 hidden sm:table-cell">Kategori</th>
                  <th className="text-left font-semibold px-4 py-3 hidden md:table-cell">Oynanma</th>
                  <th className="text-left font-semibold px-4 py-3">Öne Çıkan</th>
                  <th className="text-right font-semibold px-4 py-3">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {games.map((g) => (
                  <tr key={g.game_id} className="border-t border-border" data-testid={`admin-row-${g.slug}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img src={g.thumbnail || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%23262626'/%3E%3C/svg%3E"} alt="" className="w-10 h-10 rounded-lg object-cover" />
                        <span className="font-semibold">{g.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-muted-foreground">{g.category}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{g.plays}</td>
                    <td className="px-4 py-3">{g.featured ? <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="outline" size="icon" className="h-8 w-8" data-testid={`admin-edit-${g.slug}`} onClick={() => openEdit(g)}><Pencil className="w-3.5 h-3.5" /></Button>
                        <Button variant="outline" size="icon" className="h-8 w-8 text-destructive" data-testid={`admin-delete-${g.slug}`} onClick={() => setDelId(g.game_id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-head">{editing ? "Oyunu Düzenle" : "Yeni Oyun Ekle"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="grid gap-3">
            <div className="grid gap-1.5"><Label>Başlık</Label>
              <Input required value={form.title} data-testid="game-form-title" onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Kategori</Label>
              <Input required value={form.category} data-testid="game-form-category" placeholder="Arcade, Bulmaca, Zeka…" onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Oyun URL (iframe embed / dosya yolu)</Label>
              <Input required value={form.embed_url} data-testid="game-form-embed" placeholder="/games/oyun.html veya https://…" onChange={(e) => setForm({ ...form, embed_url: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Kapak Görseli URL</Label>
              <Input value={form.thumbnail} data-testid="game-form-thumb" placeholder="https://…" onChange={(e) => setForm({ ...form, thumbnail: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Açıklama</Label>
              <Textarea value={form.description} data-testid="game-form-desc" className="resize-none" onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Nasıl Oynanır</Label>
              <Textarea value={form.how_to_play} data-testid="game-form-how" className="resize-none" onChange={(e) => setForm({ ...form, how_to_play: e.target.value })} /></div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <Label>Öne Çıkan Oyun</Label>
              <Switch checked={form.featured} data-testid="game-form-featured" onCheckedChange={(v) => setForm({ ...form, featured: v })} />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving} data-testid="game-form-submit" className="font-semibold gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? "Kaydet" : "Ekle"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!delId} onOpenChange={(o) => !o && setDelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Oyunu sil?</AlertDialogTitle>
            <AlertDialogDescription>Bu işlem geri alınamaz. Oyun, favoriler ve yorumlar silinecek.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Vazgeç</AlertDialogCancel>
            <AlertDialogAction onClick={del} data-testid="confirm-delete" className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Sil</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
