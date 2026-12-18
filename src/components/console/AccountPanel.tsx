import { useState } from "react";
import { LogIn, LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authAvailable, signIn, signOut, signUp, useAuth } from "@/lib/auth";

function AuthDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    if (mode === "in") {
      const error = await signIn(email.trim(), password);
      if (error) setMessage({ text: error, error: true });
      else onOpenChange(false);
    } else {
      const { error, needsConfirm } = await signUp(email.trim(), password);
      if (error) setMessage({ text: error, error: true });
      else if (needsConfirm)
        setMessage({
          text: "Account created. Check your email and confirm it, then sign in.",
          error: false,
        });
      else onOpenChange(false);
    }
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{mode === "in" ? "Sign in" : "Create account"}</DialogTitle>
          <DialogDescription>
            Your scan history is saved to your account and shows up in any browser you sign in on.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="auth-email">Email</Label>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="auth-password">Password</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {message && (
            <p className={message.error ? "text-sm text-destructive" : "text-sm text-genuine"}>
              {message.text}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Sign up"}
          </Button>
          <button
            type="button"
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              setMode(mode === "in" ? "up" : "in");
              setMessage(null);
            }}
          >
            {mode === "in" ? "No account? Create one" : "Already have an account? Sign in"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Sidebar block: sign in to keep scan history across browsers, or show the signed-in account. */
export function AccountPanel() {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  if (!ready) return null;

  return (
    <div className="rounded-xl border border-sidebar-border bg-background/40 p-3">
      {user ? (
        <>
          <p className="flex items-center gap-2 text-xs font-medium text-foreground">
            <UserRound className="size-3.5 shrink-0" />
            <span className="truncate">{user.email}</span>
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            History is saved to your account.
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 h-8 w-full justify-start px-2 text-xs"
            onClick={() => void signOut()}
          >
            <LogOut className="size-3.5" /> Sign out
          </Button>
        </>
      ) : (
        <>
          <p className="text-[11px] text-muted-foreground">
            History is only in this browser. Sign in to see it anywhere.
          </p>
          <Button size="sm" className="mt-2 h-8 w-full text-xs" onClick={() => setOpen(true)}>
            <LogIn className="size-3.5" /> Sign in
          </Button>
          <AuthDialog open={open} onOpenChange={setOpen} />
        </>
      )}
    </div>
  );
}
