import http from "../api/http";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { assets } from "../assets/assets";
import { Spinner } from "./Loader";
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";

const Login = ({ setToken }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmitHandler = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await http.post(`/api/user/admin`, {
        email,
        password,
      });

      if (response.data.success) {
        setToken(response.data.token);
        navigate("/", { replace: true });
        toast.success("Admin logged in");
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.log(error);
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0F172A] px-4 py-10">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-slate-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:linear-gradient(rgba(255,255,255,0.35)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.35)_1px,transparent_1px)] [background-size:32px_32px]" />

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-[28px] border border-white/10 bg-white shadow-[0_30px_80px_rgba(0,0,0,0.35)] transition duration-300 hover:shadow-[0_34px_90px_rgba(0,0,0,0.42)] md:grid-cols-2">
        <aside className="hidden flex-col justify-between bg-slate-950 px-10 py-12 text-white md:flex">
          <div>
            <img
              src={assets.logo}
              alt="Charu Garments"
              className="h-16 w-16 rounded-2xl bg-white object-contain p-1.5 transition duration-300 hover:scale-105"
            />
            <p className="mt-8 text-[11px] uppercase tracking-[0.28em] text-slate-400">
              Admin console
            </p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight">
              Charu Garments
            </h1>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
              Manage catalog, orders, sellers, and store settings from one secure dashboard.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10">
            <ShieldCheck size={18} className="text-emerald-400" />
            Restricted access for store staff
          </div>
        </aside>

        <div className="px-6 py-8 sm:px-10 sm:py-10">
          <div className="mb-8 flex items-center gap-3 md:hidden">
            <img
              src={assets.logo}
              alt="Charu Garments"
              className="h-14 w-14 rounded-2xl object-contain"
            />
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Admin</p>
              <p className="font-semibold text-slate-900">Charu Garments</p>
            </div>
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
            Staff login
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-slate-900">Welcome back</h2>
          <p className="mt-2 text-sm text-slate-500">
            Sign in with your admin email and password.
          </p>

          <form onSubmit={onSubmitHandler} className="mt-8 space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Email address
              </label>
              <div className="group relative">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition group-focus-within:text-slate-900"
                />
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-900 outline-none transition duration-200 hover:border-slate-300 hover:bg-white focus:border-slate-900 focus:bg-white focus:shadow-[0_0_0_4px_rgba(15,23,42,0.06)]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Password
              </label>
              <div className="group relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition group-focus-within:text-slate-900"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-11 text-sm text-slate-900 outline-none transition duration-200 hover:border-slate-300 hover:bg-white focus:border-slate-900 focus:bg-white focus:shadow-[0_0_0_4px_rgba(15,23,42,0.06)]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((open) => !open)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {loading && <Spinner className="h-4 w-4 border-white/30 border-t-white" />}
              {loading ? "Signing in…" : "Login to dashboard"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
