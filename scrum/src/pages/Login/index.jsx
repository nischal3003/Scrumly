import React, { useState } from "react";
import { useFrappeAuth } from "frappe-react-sdk";

export default function Login() {
    const { login, isLoading } = useFrappeAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMsg, setErrorMsg] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        try {
            await login({ username: email, password: password });
            window.location.href = "/scrum/app";
        } catch (err) {
            console.error(err);
            setErrorMsg(err.message || "Invalid credentials. Please try again.");
        }
    };

    return (
        <div className="min-h-screen flex font-sans bg-white">

            {/* ===== Left brand panel (desktop only) ===== */}
            <div
                className="hidden lg:flex lg:flex-1 relative overflow-hidden"
                style={{
                    background:
                        'linear-gradient(135deg, #0b0f24 0%, #1e1b4b 38%, #4c1d95 78%, #6d28d9 100%)',
                }}
            >
                {/* Soft floating gradient blobs */}
                <div className="absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-indigo-400/20 blur-[100px] animate-float-slow pointer-events-none" />
                <div className="absolute -bottom-40 right-[-6rem] w-[32rem] h-[32rem] rounded-full bg-fuchsia-400/15 blur-[120px] animate-float-slower pointer-events-none" />
                <div className="absolute top-1/2 left-1/3 w-72 h-72 rounded-full bg-violet-300/10 blur-[80px] animate-float-slow pointer-events-none" style={{ animationDelay: '4s' }} />

                {/* Faint dot grid */}
                <div
                    className="absolute inset-0 opacity-[0.07] pointer-events-none"
                    style={{
                        backgroundImage:
                            'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                        maskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
                        WebkitMaskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
                    }}
                />

                {/* Concentric rings ornament */}
                <svg
                    className="absolute -top-24 -right-24 w-[28rem] h-[28rem] opacity-[0.18] pointer-events-none animate-float-slower"
                    viewBox="0 0 200 200"
                >
                    <defs>
                        <radialGradient id="ringGrad" cx="50%" cy="50%" r="50%">
                            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
                            <stop offset="100%" stopColor="rgba(255,255,255,0.6)" />
                        </radialGradient>
                    </defs>
                    <circle cx="100" cy="100" r="40" fill="none" stroke="url(#ringGrad)" strokeWidth="0.6" />
                    <circle cx="100" cy="100" r="60" fill="none" stroke="url(#ringGrad)" strokeWidth="0.5" />
                    <circle cx="100" cy="100" r="80" fill="none" stroke="url(#ringGrad)" strokeWidth="0.4" />
                    <circle cx="100" cy="100" r="100" fill="none" stroke="url(#ringGrad)" strokeWidth="0.3" />
                </svg>

                {/* Slow shimmer sweep */}
                <div className="absolute inset-0 shimmer-overlay pointer-events-none" />

                {/* ----- Brand content ----- */}
                <div className="relative z-10 flex flex-col justify-between p-12 xl:p-16 w-full text-white">

                    {/* Top: Logo + wordmark */}
                    <div className="flex items-center gap-3 animate-pop-in">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-[0_8px_24px_-6px_rgba(124,58,237,0.6)] ring-1 ring-white/10">
                            <svg width="24" height="24" viewBox="0 0 24 24">
                                <rect x="3"   y="9"  width="14" height="11" rx="2.2" fill="white" opacity="0.35" />
                                <rect x="5.5" y="6"  width="14" height="11" rx="2.2" fill="white" opacity="0.65" />
                                <rect x="8"   y="3"  width="13" height="11" rx="2.2" fill="white" />
                            </svg>
                        </div>
                        <span className="text-lg font-semibold tracking-tight">Scrumly</span>
                    </div>

                    {/* Middle: Hero copy */}
                    <div className="space-y-7 max-w-md animate-pop-in" style={{ animationDelay: '120ms' }}>
                        <h1 className="text-4xl xl:text-5xl font-semibold tracking-tight leading-[1.1] m-0">
                            Ship sprints,
                            <br />
                            <span className="bg-gradient-to-r from-indigo-200 via-violet-200 to-fuchsia-200 bg-clip-text text-transparent">not surprises.</span>
                        </h1>
                        <p className="text-white/70 text-base xl:text-lg leading-relaxed m-0">
                            Plan, track, and run your team's sprints from one calm dashboard. Built for makers who actually ship.
                        </p>

                        {/* Feature bullets */}
                        <ul className="space-y-3.5 pt-2 m-0 p-0 list-none">
                            <FeatureBullet tone="indigo" label="Live boards, sprints, and burndown" />
                            <FeatureBullet tone="violet" label="Achievements, streaks & velocity history" />
                            <FeatureBullet tone="fuchsia" label="Frappe-native — no separate database" />
                        </ul>
                    </div>

                    {/* Bottom: Footer */}
                    <p className="text-xs text-white/40 m-0 tracking-wide">© 2026 Scrumly · Built on Frappe</p>
                </div>
            </div>

            {/* ===== Right form panel ===== */}
            <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-slate-50 relative">

                {/* Subtle background dots on right side too */}
                <div
                    className="absolute inset-0 opacity-[0.4] pointer-events-none"
                    style={{
                        backgroundImage:
                            'radial-gradient(circle at 1px 1px, #e2e8f0 1px, transparent 0)',
                        backgroundSize: '32px 32px',
                        maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
                        WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
                    }}
                />

                <div className="w-full max-w-md relative z-10 animate-pop-in" style={{ animationDelay: '80ms' }}>

                    {/* Mobile-only logo */}
                    <div className="lg:hidden flex items-center gap-3 mb-10 justify-center">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center shadow-md ring-1 ring-white/10">
                            <svg width="22" height="22" viewBox="0 0 24 24">
                                <rect x="3"   y="9"  width="14" height="11" rx="2.2" fill="white" opacity="0.35" />
                                <rect x="5.5" y="6"  width="14" height="11" rx="2.2" fill="white" opacity="0.65" />
                                <rect x="8"   y="3"  width="13" height="11" rx="2.2" fill="white" />
                            </svg>
                        </div>
                        <span className="text-lg font-semibold tracking-tight text-slate-900">Scrumly</span>
                    </div>

                    <h2 className="text-3xl font-semibold tracking-tight text-slate-900 m-0 leading-tight">Welcome back</h2>
                    <p className="text-sm text-slate-500 mt-2 mb-8 m-0">Sign in with your Frappe credentials to continue.</p>

                    {errorMsg && (
                        <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200/70 text-rose-700 text-sm flex items-start gap-2.5 animate-pop-in">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            <span className="leading-snug">{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <Field
                            label="Email or Username"
                            icon={<MailIcon />}
                        >
                            <input
                                autoFocus
                                type="text"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@company.com"
                                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all"
                            />
                        </Field>

                        <Field
                            label="Password"
                            icon={<LockIcon />}
                        >
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all"
                            />
                        </Field>

                        <button
                            type="submit"
                            disabled={isLoading || !email || !password}
                            className="w-full mt-2 px-4 py-3 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 text-white text-sm font-semibold tracking-tight shadow-[0_8px_20px_-6px_rgba(124,58,237,0.5)] hover:shadow-[0_12px_28px_-6px_rgba(124,58,237,0.65)] hover:-translate-y-px active:translate-y-0 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-[0_8px_20px_-6px_rgba(124,58,237,0.5)] flex items-center justify-center gap-2 cursor-pointer border-none outline-none"
                        >
                            {isLoading ? (
                                <>
                                    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                                    </svg>
                                    Signing in...
                                </>
                            ) : (
                                <>
                                    Sign in
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                        <line x1="5" y1="12" x2="19" y2="12" />
                                        <polyline points="12 5 19 12 12 19" />
                                    </svg>
                                </>
                            )}
                        </button>
                    </form>

                    <p className="text-xs text-slate-400 text-center mt-8 m-0">
                        Trouble signing in?{' '}
                        <a href="/login" className="text-indigo-600 hover:text-indigo-700 font-semibold transition-colors">
                            Use Frappe login
                        </a>
                    </p>
                </div>
            </div>
        </div>
    );
}

function Field({ label, icon, children }) {
    return (
        <div>
            <label className="block text-xs font-semibold uppercase tracking-widest text-slate-500 mb-2">{label}</label>
            <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">{icon}</span>
                {children}
            </div>
        </div>
    );
}

function FeatureBullet({ tone, label }) {
    const tones = {
        indigo: 'bg-indigo-500/20 border-indigo-300/30 text-indigo-200',
        violet: 'bg-violet-500/20 border-violet-300/30 text-violet-200',
        fuchsia: 'bg-fuchsia-500/20 border-fuchsia-300/30 text-fuchsia-200',
    };
    const c = tones[tone] || tones.indigo;
    return (
        <li className="flex items-center gap-3 text-sm text-white/80">
            <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${c}`}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                </svg>
            </span>
            {label}
        </li>
    );
}

const MailIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
        <polyline points="22,6 12,13 2,6" />
    </svg>
);

const LockIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
);
