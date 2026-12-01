import { FormEvent, useEffect, useState } from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { Building2, LoaderCircle, LogOut, Mail, Phone, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { RestaurantPOS } from "@/components/hotel/RestaurantPOS";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { demoBookings } from "@/components/layout/demoStore";

type RestaurantProfile = {
  full_name: string;
  email: string;
  phone: string | null;
  department: string | null;
  avatar_url: string | null;
};

const ignoreFolioCharge = (_bookingId: string, _amount: number, _description: string) => {};

export default function StandaloneRestaurantPOS() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<RestaurantProfile | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) setProfile(null);
      setSessionLoading(false);
    });

    void supabase.auth.getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        setSessionLoading(false);
      })
      .catch(() => {
        if (active) setSessionLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    let active = true;
    setProfileLoading(true);
    void supabase
      .from("profiles")
      .select("full_name,email,phone,department,avatar_url")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) {
          setProfile(data);
          setProfileLoading(false);
        }
      }, () => {
        if (active) {
          setProfile(null);
          setProfileLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningIn(true);
    setAuthError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthError("Sign-in failed. Check your email and password, then try again.");
      }
    } catch {
      setAuthError("Sign-in is temporarily unavailable. Please try again.");
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Could not sign out. Please try again.");
  };

  if (sessionLoading) {
    return (
      <main className="min-h-screen grid place-items-center bg-muted/20">
        <LoaderCircle className="h-6 w-6 animate-spin text-primary" aria-label="Loading account" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-muted/20 px-4 py-10 sm:py-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-md bg-primary text-primary-foreground">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold">Restaurant POS</p>
              <p className="text-sm text-muted-foreground">Hotel operations workspace</p>
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Sign in</CardTitle>
              <CardDescription>Use your existing account to open the restaurant workspace.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleSignIn}>
                <div className="space-y-2">
                  <Label htmlFor="restaurant-email">Email</Label>
                  <Input
                    id="restaurant-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="restaurant-password">Password</Label>
                  <Input
                    id="restaurant-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
                {authError && <p role="alert" className="text-sm text-destructive">{authError}</p>}
                <Button type="submit" className="w-full" disabled={signingIn}>
                  {signingIn && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                  {signingIn ? "Signing in…" : "Sign in to Restaurant POS"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  const metadataName = user.user_metadata?.full_name;
  const metadataAvatar = user.user_metadata?.avatar_url;
  const displayName = profile?.full_name?.trim()
    || (typeof metadataName === "string" ? metadataName : "")
    || user.email?.split("@")[0]
    || "Restaurant staff";
  const displayEmail = profile?.email || user.email || "";
  const displayPhone = profile?.phone || user.phone || "";
  const avatarUrl = profile?.avatar_url
    || (typeof metadataAvatar === "string" ? metadataAvatar : undefined);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold leading-tight">Restaurant POS</p>
              <p className="text-xs text-muted-foreground">Standalone restaurant workspace</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-3 sm:justify-end">
            <Avatar className="h-10 w-10 shrink-0">
              <AvatarImage src={avatarUrl} alt={displayName} />
              <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 sm:flex-initial">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{displayEmail}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                {displayPhone && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Phone className="h-3 w-3" />{displayPhone}
                  </span>
                )}
                {profile?.department && (
                  <Badge variant="secondary" className="gap-1 px-2 py-0 text-xs">
                    <Building2 className="h-3 w-3" />{profile.department}
                  </Badge>
                )}
                {profileLoading && <span className="text-xs text-muted-foreground">Loading profile…</span>}
              </div>
            </div>
            <Button variant="outline" size="icon" aria-label="Sign out" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] p-4 md:p-6">
        <RestaurantPOS bookings={demoBookings} onAddChargeToFolio={ignoreFolioCharge} />
      </main>
    </div>
  );
}