import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Lock, Coffee } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getAdminToken } from "@/lib/queryClient";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    const token = getAdminToken();
    if (token) {
      fetch("/api/admin/check", { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(d => {
          if (d.isAdmin) setLocation("/");
          else localStorage.removeItem("adminToken");
        })
        .catch(() => localStorage.removeItem("adminToken"));
    }
  }, [setLocation]);

  const handleLogin = async () => {
    if (!password.trim()) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        toast({ title: "Wrong password", variant: "destructive" });
        setIsLoading(false);
        return;
      }
      const { token } = await res.json();
      localStorage.setItem("adminToken", token);
      toast({ title: "Admin mode enabled" });
      setLocation("/");
    } catch {
      toast({ title: "Login failed", variant: "destructive" });
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#f5f0e8] flex items-center justify-center p-4">
      <div className="paper-texture hand-drawn-card bg-background p-8 max-w-sm w-full shadow-xl" style={{ transform: "rotate(-0.5deg)" }}>
        <div className="flex items-center justify-center mb-6">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Coffee className="w-6 h-6 text-primary" />
          </div>
        </div>
        <h1 className="text-xl font-bubble text-center text-foreground mb-1">Admin Login</h1>
        <p className="text-sm text-muted-foreground text-center mb-6">Sign in to manage your spots</p>

        <div className="space-y-4">
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="password"
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              className="pl-10 hand-drawn-input"
            />
          </div>
          <Button
            onClick={handleLogin}
            disabled={!password.trim() || isLoading}
            className="w-full hand-drawn-button"
          >
            {isLoading ? "Signing in..." : "Sign In"}
          </Button>
        </div>

        <div className="mt-6 pt-4 border-t border-border">
          <button
            onClick={() => setLocation("/")}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors w-full text-center"
          >
            Back to map
          </button>
        </div>
      </div>
    </div>
  );
}
