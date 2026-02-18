"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({ error: "Ошибка авторизации" }));
        toast.error(payload.error ?? "Ошибка авторизации");
        return;
      }

      toast.success("Вход выполнен");
      router.push(params.get("next") ?? "/admin");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="docs-card mx-auto w-full max-w-md space-y-4 p-6" onSubmit={onSubmit}>
      <h1 className="font-title text-xl text-amber-200">Admin Login</h1>
      <label className="field">
        <span>Email</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </label>
      <label className="field">
        <span>Password</span>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      </label>
      <button className="btn btn-primary w-full" type="submit" disabled={loading}>
        {loading ? "Вход..." : "Войти"}
      </button>
    </form>
  );
}