"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/providers";
import { safeRedirectPath } from "@/lib/api-errors.mjs";
import { imageBlurProps } from "@/lib/image-blur.mjs";

export function AuthForm({ mode, expired = false }: { mode: "login" | "register"; expired?: boolean }) {
  const router = useRouter();
  const { login, register } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const registering = mode === "register";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      if (registering) await register(name.trim(), email.trim(), password);
      await login(email.trim(), password);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeRedirectPath(next, "/portal"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "We couldn’t complete that request.");
    } finally { setBusy(false); }
  }

  return <div className="auth-wrap"><aside className="auth-aside"><Image className="auth-image" src="/images/cinematic-spices.png" alt="" fill sizes="50vw" {...imageBlurProps("dark")}/><span className="eyebrow hero-eyebrow">Welcome to the Yashoda table</span><h1>Good flavour has a way of bringing us together.</h1><p>Sign in to follow your orders, or make a consumer account to get started.</p></aside><section className="auth-main"><div className="auth-card"><span className="eyebrow">SpiceChain account</span><h2>{registering ? "A seat at our table." : "Welcome back."}</h2><p>{registering ? "Create a consumer account to place and follow your orders." : "Sign in to continue to your Yashoda Masale account."}</p>
    <form className="form-stack" onSubmit={submit}>
      {registering && <div className="field"><label htmlFor="name">Full name</label><input id="name" autoComplete="name" required maxLength={200} value={name} onChange={event => setName(event.target.value)}/></div>}
      <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)}/></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined} required value={password} onChange={event => setPassword(event.target.value)}/>{registering && <small className="field-help">Use at least 8 characters.</small>}</div>
      {expired && <div className="form-note form-notice" role="status">Your session expired. Please sign in again.</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      <button className="button button-dark button-full" disabled={busy}>{busy ? "Please wait…" : registering ? "Create my account" : "Sign in"}</button>
    </form>
    <p className="auth-switch">{registering ? "Already have an account?" : "New to Yashoda Masale?"} <Link href={registering ? "/account/login" : "/account/register"}>{registering ? "Sign in" : "Create an account"}</Link></p>
    <p className="form-note">Staff and partner accounts are created by an owner. Public registration always creates a consumer account.</p>
  </div></section></div>;
}
