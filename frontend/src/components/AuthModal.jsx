import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, Mail } from "lucide-react";
import api, { formatError, API, setToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

function DiscordIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" {...props}>
      <path d="M20.317 4.369A19.79 19.79 0 0 0 15.885 3a13.5 13.5 0 0 0-.617 1.27 18.27 18.27 0 0 0-5.535 0A13.5 13.5 0 0 0 9.115 3a19.74 19.74 0 0 0-4.432 1.37C1.578 9.046.734 13.579 1.146 18.057a19.9 19.9 0 0 0 6.073 3.058c.492-.672.93-1.386 1.307-2.135a12.9 12.9 0 0 1-2.06-.99c.173-.126.342-.259.505-.395a14.2 14.2 0 0 0 12.058 0c.165.14.334.271.505.395-.658.388-1.35.72-2.06.99.377.749.815 1.463 1.307 2.135a19.86 19.86 0 0 0 6.073-3.058c.485-5.19-.829-9.681-3.663-13.688ZM8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.095 2.157 2.42 0 1.333-.955 2.418-2.157 2.418Zm7.96 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.211 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 4.75c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.46 14.97.5 12 .5A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 6.68 9.14 4.75 12 4.75Z" />
    </svg>
  );
}

export default function AuthModal({ open, onOpenChange }) {
  const { setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [login, setLogin] = useState({ email: "", password: "" });
  const [reg, setReg] = useState({ name: "", email: "", password: "" });

  const submitLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", login);
      setToken(data.token);
      setUser(data);
      toast.success(`Hoş geldin, ${data.name}!`);
      onOpenChange(false);
    } catch (err) {
      toast.error(formatError(err.response?.data?.detail));
    } finally {
      setLoading(false);
    }
  };

  const submitReg = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", reg);
      setToken(data.token);
      setUser(data);
      toast.success(`Hesabın oluşturuldu, hoş geldin ${data.name}!`);
      onOpenChange(false);
    } catch (err) {
      toast.error(formatError(err.response?.data?.detail));
    } finally {
      setLoading(false);
    }
  };

  const discordLogin = () => {
    window.location.href = `${API}/auth/discord/login`;
  };

  const googleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] border-border/60 bg-card/95 backdrop-blur-xl" data-testid="auth-modal">
        <DialogHeader>
          <DialogTitle className="font-head text-2xl">Miyotu Games'e Katıl</DialogTitle>
          <p className="text-sm text-muted-foreground">Skorlarını kaydet, favorilerini oluştur ve yorum yap.</p>
        </DialogHeader>

        <div className="grid gap-2.5">
          <Button onClick={discordLogin} data-testid="discord-login-button"
            className="w-full h-11 bg-discord hover:bg-discord/90 text-white font-semibold gap-2 transition-transform hover:-translate-y-0.5">
            <DiscordIcon /> Discord ile Giriş Yap
          </Button>
          <Button onClick={googleLogin} data-testid="google-login-button" variant="outline"
            className="w-full h-11 gap-2 font-semibold transition-transform hover:-translate-y-0.5">
            <GoogleIcon /> Google ile Giriş Yap
          </Button>
        </div>

        <div className="relative my-1 text-center">
          <span className="relative z-10 bg-card px-3 text-xs font-mono uppercase tracking-widest text-muted-foreground">veya e-posta</span>
          <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
        </div>

        <Tabs defaultValue="login">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="login" data-testid="tab-login">Giriş Yap</TabsTrigger>
            <TabsTrigger value="register" data-testid="tab-register">Kayıt Ol</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={submitLogin} className="grid gap-3 pt-2">
              <div className="grid gap-1.5">
                <Label>E-posta</Label>
                <Input type="email" required value={login.email} data-testid="login-email"
                  onChange={(e) => setLogin({ ...login, email: e.target.value })} placeholder="ornek@mail.com" />
              </div>
              <div className="grid gap-1.5">
                <Label>Şifre</Label>
                <Input type="password" required value={login.password} data-testid="login-password"
                  onChange={(e) => setLogin({ ...login, password: e.target.value })} placeholder="••••••••" />
              </div>
              <Button type="submit" disabled={loading} data-testid="login-submit" className="h-11 gap-2 font-semibold">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />} Giriş Yap
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={submitReg} className="grid gap-3 pt-2">
              <div className="grid gap-1.5">
                <Label>Kullanıcı Adı</Label>
                <Input required value={reg.name} data-testid="register-name"
                  onChange={(e) => setReg({ ...reg, name: e.target.value })} placeholder="Oyuncu adın" />
              </div>
              <div className="grid gap-1.5">
                <Label>E-posta</Label>
                <Input type="email" required value={reg.email} data-testid="register-email"
                  onChange={(e) => setReg({ ...reg, email: e.target.value })} placeholder="ornek@mail.com" />
              </div>
              <div className="grid gap-1.5">
                <Label>Şifre (en az 6 karakter)</Label>
                <Input type="password" required value={reg.password} data-testid="register-password"
                  onChange={(e) => setReg({ ...reg, password: e.target.value })} placeholder="••••••••" />
              </div>
              <Button type="submit" disabled={loading} data-testid="register-submit" className="h-11 gap-2 font-semibold">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Hesap Oluştur
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
