import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Gamepad2 } from "lucide-react";
import api from "@/lib/api";
import { setToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const params = new URLSearchParams(window.location.hash.replace("#", ""));
    const sessionId = params.get("session_id");
    (async () => {
      try {
        const { data } = await api.post("/auth/session", {}, { headers: { "X-Session-ID": sessionId } });
        setToken(data.token);
        setUser(data);
      } catch {
        // ignore, will land as guest
      } finally {
        window.history.replaceState(null, "", "/");
        navigate("/", { replace: true });
      }
    })();
  }, [navigate, setUser]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground">
      <Gamepad2 className="w-10 h-10 text-primary animate-pulse" />
      <p className="font-head font-semibold">Giriş yapılıyor…</p>
    </div>
  );
}
