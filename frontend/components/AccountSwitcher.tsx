import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, ArrowLeft, X } from 'lucide-react';
import {
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  githubProvider,
  signInWithPopup,
  getRedirectResult,
  sendPasswordResetEmail
} from '../firebase';
import GoogleLogin from './GoogleLogin';

interface AuthScreenProps {
  onGuestLogin?: () => void;
}

interface SavedAccount {
  id: string;
  name: string;
  email: string;
  avatar: string;
  lastActive: number;
}

type AuthView = 'list' | 'login' | 'register';

export const AccountSwitcher: React.FC<AuthScreenProps> = ({ onGuestLogin }) => {
  const [view, setView] = useState<AuthView>('login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);
  const [showDevBypass, setShowDevBypass] = useState(false);

  useEffect(() => {
    const handleRedirect = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result) {
          // Redirect sign-in succeeded; onAuthStateChanged handles profile loading
        }
      } catch (err: any) {
        console.error("Redirect result error:", err);
        setError(err.message || "Authentication failed during redirect.");
      }
    };
    handleRedirect();

    const saved = localStorage.getItem('zen_recent_accounts');
    if (saved) {
      try {
        const accounts: SavedAccount[] = JSON.parse(saved);
        if (accounts.length > 0) {
          setSavedAccounts(accounts.sort((a, b) => b.lastActive - a.lastActive));
          setView('list');
        }
      } catch (e) {
        console.error("Failed to parse saved accounts", e);
      }
    }
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setShowDevBypass(false);

    if (view === 'register') {
      const trimmedName = name.trim();
      const trimmedUsername = username.trim();
      const trimmedEmail = email.trim();

      if (!trimmedName) {
        setError("Please enter your name.");
        return;
      }
      if (!trimmedUsername) {
        setError("Please enter a username.");
        return;
      }
      if (/\s/.test(trimmedUsername)) {
        setError("Username cannot contain spaces.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }

      setLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName });
        try {
          localStorage.setItem(
            `ilmora_pending_signup_${cred.user.uid}`,
            JSON.stringify({
              name: trimmedName,
              username: trimmedUsername,
              email: trimmedEmail,
            })
          );
        } catch {
          // ignore storage errors
        }
      } catch (err: any) {
        let msg = "Registration failed. Please check your details.";
        if (err.code === 'auth/email-already-in-use') {
          msg = "An account with this email already exists.";
        } else if (err.code === 'auth/weak-password') {
          msg = "Password should be at least 6 characters.";
        } else if (err.code === 'auth/invalid-email') {
          msg = "Please enter a valid email address.";
        }
        setError(msg);
        if (err.code === 'auth/unauthorized-domain') setShowDevBypass(true);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: any) {
      let msg = "Authentication failed. Please check your credentials.";
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        msg = "Invalid email or password.";
      } else if (err.code === 'auth/invalid-email') {
        msg = "Please enter a valid email address.";
      }
      setError(msg);
      if (err.code === 'auth/unauthorized-domain') setShowDevBypass(true);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError("Please enter your email address first.");
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      await sendPasswordResetEmail(auth, email);
      setSuccessMessage("Password reset email sent! Please check your inbox.");
    } catch (err: any) {
      console.error("Reset error:", err);
      let msg = "Failed to send reset email.";
      if (err.code === 'auth/user-not-found') msg = "No user found with this email.";
      if (err.code === 'auth/invalid-email') msg = "Invalid email format.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGithubLogin = async () => {
    setLoading(true);
    setError('');
    setShowDevBypass(false);

    try {
      await signInWithPopup(auth, githubProvider);
    } catch (err: any) {
      console.error("GitHub login error:", err);
      if (err.code === 'auth/popup-closed-by-user') {
        setError("Sign-in cancelled.");
      } else if (err.code === 'auth/account-exists-with-different-credential') {
        setError("An account already exists with the same email using another sign-in method.");
      } else if (err.code === 'auth/unauthorized-domain') {
        setError("Domain unauthorized. Please use guest login or authorized domain.");
        setShowDevBypass(true);
      } else {
        setError(err.message || "GitHub Sign-In failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const selectAccount = (account: SavedAccount) => {
    setEmail(account.email || '');
    setView('login');
  };

  const removeAccount = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedAccounts.filter(acc => acc.id !== id);
    setSavedAccounts(updated);
    localStorage.setItem('zen_recent_accounts', JSON.stringify(updated));
    if (updated.length === 0) setView('login');
  };

  const isUrl = (str: string) => str && (str.startsWith('http') || str.startsWith('data:'));

  const getInitials = (nameStr: string) => {
    const parts = nameStr.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return 'ST';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const navigateToPolicy = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    window.history.pushState({}, '', path);
    window.dispatchEvent(new Event('popstate'));
  };

  const renderWordmark = (sizeClass = 'text-[clamp(2.25rem,min(3.4vw,5.4vh),3.25rem)]') => (
    <div className="inline-flex items-start select-none">
      <span className={`${sizeClass} font-extrabold tracking-tight leading-none`}>
        <span className="text-on-primary-fixed dark:text-primary-fixed">ilmo</span>
        <span className="text-on-primary-fixed-variant dark:text-primary">raa</span>
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 36 32"
        className="w-[clamp(1.35rem,min(2.1vw,3.4vh),1.85rem)] h-[clamp(1.35rem,min(2.1vw,3.4vh),1.85rem)] -mt-[0.4rem] ml-0.5 shrink-0 text-tertiary"
        fill="none"
      >
        <path
          d="M12 4.5L10.5 1.5M18 3.5V0.5M24 4.5L25.5 1.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M18 11.5C14.5 9.2 9.5 9 5.5 10.5V24.5C9.5 23 14.5 23.2 18 25.5C21.5 23.2 26.5 23 30.5 24.5V10.5C26.5 9 21.5 9.2 18 11.5Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M18 11.5V25.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </div>
  );

  return (
    <div className="h-screen w-full grid grid-cols-1 lg:grid-cols-2 overflow-hidden bg-slate-50 dark:bg-background text-slate-900 dark:text-on-surface selection:bg-primary-container selection:text-on-primary-container">
      {/* Left Panel: Brand & Hero Showcase */}
      <section
        className="hidden lg:flex flex-col items-center justify-center h-full px-[clamp(1.5rem,4vw,4rem)] py-[clamp(1rem,3vh,2.5rem)] text-center relative overflow-hidden bg-slate-50 dark:bg-background"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 dark:hidden"
          style={{
            background:
              'radial-gradient(circle at 12% 14%, rgba(226, 223, 255, 0.92) 0%, transparent 52%), radial-gradient(circle at 92% 16%, rgba(255, 220, 198, 0.78) 0%, transparent 50%), linear-gradient(180deg, rgba(226, 223, 255, 0.35) 0%, #f8fafc 65%, #f8fafc 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:block"
          style={{
            background:
              'radial-gradient(circle at 15% 18%, rgba(51, 45, 188, 0.25) 0%, transparent 52%), radial-gradient(circle at 88% 18%, rgba(174, 86, 0, 0.16) 0%, transparent 48%), #131313',
          }}
        />

        <div className="relative z-10 flex flex-col items-center max-h-full">
          {renderWordmark()}

          <div className="w-full max-w-[min(28vw,44vh,410px)] my-[clamp(1rem,3.4vh,2.25rem)] flex flex-col items-center justify-center">
            <img
              src="/assets/ilmoraa-mascot.png"
              alt="ilmoraa study mascot"
              className="w-full max-h-[41vh] object-contain animate-freeform-float select-none relative z-10"
            />
            <div
              aria-hidden="true"
              className="w-[54%] h-[clamp(0.75rem,1.4vh,1.15rem)] rounded-full bg-on-primary-fixed-variant/15 dark:bg-black/45 blur-md -mt-2"
            />
          </div>

          <h1 className="text-[clamp(1.65rem,min(2.6vw,4vh),2.45rem)] font-bold leading-[1.18] tracking-tight text-slate-900 dark:text-on-surface max-w-[30rem]">
            Let&rsquo;s start your learning
            <br />
            adventure today.
          </h1>
          <p className="mt-[clamp(0.5rem,1.2vh,0.9rem)] text-[clamp(0.875rem,min(1.1vw,2vh),1.05rem)] text-on-secondary-fixed-variant dark:text-on-surface-variant">
            Your personalized study partner is ready.
          </p>
        </div>
      </section>

      {/* Right Panel: Login Canvas & Card */}
      <section className="relative flex flex-col items-center justify-center h-full px-[clamp(1rem,3vw,2.5rem)] py-[clamp(0.75rem,2.5vh,2rem)] bg-gradient-to-br from-primary via-[#d4d2ff] to-primary-fixed dark:from-[#1b1a30] dark:via-[#161526] dark:to-background overflow-hidden">
        {/* Repeating Line-Art Study Doodle Overlay */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.12] dark:opacity-[0.08] text-outline-variant dark:text-outline"
        >
          <defs>
            <pattern id="studyDoodlePattern" width="220" height="220" patternUnits="userSpaceOnUse">
              {/* 4-point star */}
              <path
                d="M34 22L36.5 29.5L44 32L36.5 34.5L34 42L31.5 34.5L24 32L31.5 29.5Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Graduation cap */}
              <g transform="translate(118 24) rotate(-12)">
                <path
                  d="M20 4L2 12L20 20L38 12L20 4Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 15.5V24.5C9 27 14 29 20 29C26 29 31 27 31 24.5V15.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path d="M36 13V24" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </g>
              {/* Pencil */}
              <g transform="translate(26 116) rotate(-32)">
                <path
                  d="M4 18L18 4L24 10L10 24L2 26L4 18Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path d="M15 7L21 13" stroke="currentColor" strokeWidth="1.6" />
              </g>
              {/* Lightbulb */}
              <g transform="translate(142 122) rotate(12)">
                <path
                  d="M14 4C8.5 4 4 8.5 4 14C4 17.5 6 20.5 9 22.2V26H19V22.2C22 20.5 24 17.5 24 14C24 8.5 19.5 4 14 4Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path d="M10 29H18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M14 0V2M25 5L23.5 6.5M3 5L4.5 6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </g>
              {/* Small secondary 4-point star */}
              <path
                d="M96 178L98 183L103 185L98 187L96 192L94 187L89 185L94 183Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#studyDoodlePattern)" />
        </svg>

        {/* Compact Mobile Brand Header */}
        <div className="relative z-10 lg:hidden mb-[clamp(0.75rem,2vh,1.25rem)] flex justify-center shrink-0">
          {renderWordmark('text-[clamp(1.75rem,6vw,2.25rem)]')}
        </div>

        {/* Login Card */}
        <div
          className={`relative z-10 w-full ${
            view === 'register'
              ? 'max-w-[min(92vw,clamp(360px,32vw,460px))] p-[clamp(1.2rem,min(2.3vw,3.1vh),2.2rem)]'
              : 'max-w-[min(90vw,clamp(340px,29vw,430px))] p-[clamp(1.5rem,min(2.8vw,4vh),2.6rem)]'
          } bg-white dark:bg-surface-container-low rounded-3xl border border-[#e5e7eb] dark:border-surface-container-high shadow-[0_20px_50px_rgba(94,92,230,0.16)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)]`}
        >
          {((savedAccounts.length > 0 && view !== 'list') || view === 'register') && (
            <button
              type="button"
              onClick={() => {
                setView(savedAccounts.length > 0 && view !== 'register' ? 'list' : 'login');
                setError('');
                setSuccessMessage('');
              }}
              className="min-h-0 min-w-0 mb-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-on-secondary-fixed-variant dark:text-on-surface-variant hover:text-on-primary-fixed-variant dark:hover:text-primary transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}

          {/* Card Header (left-aligned) */}
          <div className="text-left">
            <h2 className="text-[clamp(1.4rem,min(2vw,3.4vh),1.85rem)] font-bold text-slate-900 dark:text-on-surface tracking-tight">
              {view === 'register' ? 'Create account' : 'Welcome back!'}
            </h2>
            <p className="mt-1 text-[clamp(0.8rem,min(0.95vw,1.8vh),0.925rem)] text-on-secondary-fixed-variant dark:text-on-surface-variant">
              {view === 'list'
                ? 'Choose an account to access your study space.'
                : view === 'register'
                  ? 'Enter your details to start your study space.'
                  : 'Enter your details to access your study space.'}
            </p>
          </div>

          {view === 'list' ? (
            <div className="mt-7 space-y-4">
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    onClick={() => selectAccount(acc)}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[#e5e7eb] dark:border-outline-variant bg-white dark:bg-surface-container hover:border-primary-container dark:hover:border-primary shadow-sm cursor-pointer transition-all group"
                  >
                    <div className="w-9 h-9 rounded-full bg-on-primary-fixed-variant dark:bg-primary-container text-on-primary-container flex items-center justify-center overflow-hidden shrink-0 font-bold text-xs">
                      {isUrl(acc.avatar) ? (
                        <img src={acc.avatar} alt={acc.name} className="w-full h-full object-cover" />
                      ) : (
                        getInitials(acc.name)
                      )}
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <h4 className="font-semibold text-slate-900 dark:text-on-surface text-sm truncate">
                        {acc.name}
                      </h4>
                      <p className="text-xs text-outline truncate">{acc.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => removeAccount(acc.id, e)}
                      className="min-h-0 min-w-0 w-7 h-7 flex items-center justify-center rounded-full text-outline hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                      title="Remove account"
                      aria-label="Remove account"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setView('login');
                  setEmail('');
                  setPassword('');
                  setError('');
                  setSuccessMessage('');
                }}
                className="w-full h-11 rounded-full border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface font-medium text-sm hover:border-primary-container dark:hover:border-primary transition-colors cursor-pointer bg-white dark:bg-surface-container"
              >
                Use another account
              </button>
            </div>
          ) : (
            <div>
              <form
                onSubmit={handleEmailAuth}
                className={
                  view === 'register'
                    ? 'mt-[clamp(0.75rem,1.8vh,1.2rem)] space-y-[clamp(0.5rem,1.25vh,0.85rem)]'
                    : 'mt-[clamp(1.1rem,2.6vh,1.75rem)] space-y-[clamp(0.75rem,1.9vh,1.2rem)]'
                }
              >
                {view === 'register' && (
                  <>
                    {/* Full Name */}
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-[clamp(0.76rem,min(0.86vw,1.6vh),0.86rem)] font-medium text-slate-900 dark:text-on-surface mb-1"
                      >
                        Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full h-[clamp(2.25rem,4.5vh,2.65rem)] px-3.5 rounded-xl bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition text-[clamp(0.82rem,min(0.9vw,1.7vh),0.9rem)]"
                        placeholder="e.g., Alex Morgan"
                        required
                      />
                    </div>

                    {/* Username */}
                    <div>
                      <label
                        htmlFor="auth-username"
                        className="block text-[clamp(0.76rem,min(0.86vw,1.6vh),0.86rem)] font-medium text-slate-900 dark:text-on-surface mb-1"
                      >
                        Username
                      </label>
                      <input
                        id="auth-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full h-[clamp(2.25rem,4.5vh,2.65rem)] px-3.5 rounded-xl bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition text-[clamp(0.82rem,min(0.9vw,1.7vh),0.9rem)]"
                        placeholder="e.g., alex_learns"
                        required
                      />
                    </div>
                  </>
                )}

                {/* Email ID / Username or Email */}
                <div>
                  <label
                    htmlFor="auth-email"
                    className={`block font-medium text-slate-900 dark:text-on-surface ${
                      view === 'register'
                        ? 'text-[clamp(0.76rem,min(0.86vw,1.6vh),0.86rem)] mb-1'
                        : 'text-[clamp(0.8rem,min(0.9vw,1.75vh),0.9rem)] mb-1.5'
                    }`}
                  >
                    {view === 'register' ? 'Email ID' : 'Username or Email'}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full px-3.5 sm:px-4 rounded-xl bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition ${
                      view === 'register'
                        ? 'h-[clamp(2.25rem,4.5vh,2.65rem)] text-[clamp(0.82rem,min(0.9vw,1.7vh),0.9rem)]'
                        : 'h-[clamp(2.45rem,5vh,2.85rem)] text-[clamp(0.85rem,min(0.95vw,1.8vh),0.925rem)]'
                    }`}
                    placeholder={view === 'register' ? 'e.g., alex@example.com' : 'e.g., alex_learns'}
                    required
                  />
                </div>

                {/* Password (+ Confirm Password beside it in register mode) */}
                <div className={view === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
                  <div>
                    <label
                      htmlFor="auth-password"
                      className={`block font-medium text-slate-900 dark:text-on-surface ${
                        view === 'register'
                          ? 'text-[clamp(0.76rem,min(0.86vw,1.6vh),0.86rem)] mb-1'
                          : 'text-[clamp(0.8rem,min(0.9vw,1.75vh),0.9rem)] mb-1.5'
                      }`}
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`w-full px-3.5 pr-10 rounded-xl bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition ${
                          view === 'register'
                            ? 'h-[clamp(2.25rem,4.5vh,2.65rem)] text-[clamp(0.82rem,min(0.9vw,1.7vh),0.9rem)]'
                            : 'h-[clamp(2.45rem,5vh,2.85rem)] px-4 pr-11 text-[clamp(0.85rem,min(0.95vw,1.8vh),0.925rem)]'
                        }`}
                        placeholder={view === 'register' ? 'Create password' : 'Enter your password'}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="min-h-0 min-w-0 absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-on-secondary-fixed-variant dark:text-on-surface-variant hover:text-slate-900 dark:hover:text-on-surface transition-colors cursor-pointer flex items-center justify-center"
                        title={showPassword ? 'Hide password' : 'Show password'}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {view === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-[clamp(0.76rem,min(0.86vw,1.6vh),0.86rem)] font-medium text-slate-900 dark:text-on-surface mb-1"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full h-[clamp(2.25rem,4.5vh,2.65rem)] px-3.5 pr-10 rounded-xl bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition text-[clamp(0.82rem,min(0.9vw,1.7vh),0.9rem)]"
                          placeholder="Confirm password"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="min-h-0 min-w-0 absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-on-secondary-fixed-variant dark:text-on-surface-variant hover:text-slate-900 dark:hover:text-on-surface transition-colors cursor-pointer flex items-center justify-center"
                          title={showConfirmPassword ? 'Hide password' : 'Show password'}
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {view === 'login' && (
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="min-h-0 min-w-0 text-[clamp(0.72rem,min(0.82vw,1.55vh),0.8rem)] font-medium text-on-primary-fixed-variant dark:text-primary hover:text-primary-container transition cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="bg-red-50 dark:bg-error-container/40 px-3 py-2 rounded-xl border border-red-200 dark:border-error-container">
                    <p className="text-red-600 dark:text-error text-xs font-medium text-center">{error}</p>
                    {showDevBypass && onGuestLogin && (
                      <button
                        type="button"
                        onClick={onGuestLogin}
                        className="min-h-0 min-w-0 w-full mt-1.5 bg-red-100 dark:bg-error-container text-red-700 dark:text-on-error-container text-xs font-semibold py-1 rounded-full hover:bg-red-200 transition-colors cursor-pointer"
                      >
                        Dev Mode: Bypass Auth
                      </button>
                    )}
                  </div>
                )}

                {successMessage && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-900/50">
                    <p className="text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center">
                      {successMessage}
                    </p>
                  </div>
                )}

                {/* Primary CTA Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full rounded-full bg-on-primary-fixed-variant hover:bg-primary-container dark:bg-primary-container dark:hover:bg-on-primary-fixed-variant text-on-primary-container font-semibold text-[clamp(0.85rem,min(0.95vw,1.8vh),0.95rem)] shadow-[0_8px_24px_rgba(94,92,230,0.35)] hover:shadow-[0_10px_28px_rgba(94,92,230,0.5)] transition-all duration-200 cursor-pointer disabled:opacity-50 flex items-center justify-center ${
                    view === 'register'
                      ? 'mt-[clamp(0.65rem,1.6vh,1rem)] h-[clamp(2.45rem,4.9vh,2.85rem)]'
                      : 'mt-[clamp(0.9rem,2.3vh,1.5rem)] h-[clamp(2.6rem,5.4vh,3.05rem)]'
                  }`}
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-on-primary-container border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span>{view === 'register' ? 'Sign Up' : 'Log In'}</span>
                  )}
                </button>
              </form>

              {/* Sign-Up / Log-In Toggle Link */}
              <div
                className={`text-center text-[clamp(0.8rem,min(0.9vw,1.75vh),0.9rem)] ${
                  view === 'register' ? 'mt-[clamp(0.65rem,1.5vh,1rem)]' : 'mt-[clamp(0.9rem,2.1vh,1.35rem)]'
                }`}
              >
                {view === 'register' ? (
                  <>
                    <span className="text-slate-800 dark:text-on-surface-variant">Already have an account? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setView('login');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="min-h-0 min-w-0 font-semibold text-on-primary-fixed-variant dark:text-primary hover:text-primary-container hover:underline cursor-pointer"
                    >
                      Log in
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-slate-800 dark:text-on-surface-variant">New to ilmoraa? </span>
                    <button
                      type="button"
                      onClick={() => {
                        setView('register');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="min-h-0 min-w-0 font-semibold text-on-primary-fixed-variant dark:text-primary hover:text-primary-container hover:underline cursor-pointer"
                    >
                      Sign up
                    </button>
                  </>
                )}
              </div>

              {/* Social Auth Divider */}
              <div
                className={`flex items-center ${
                  view === 'register' ? 'mt-[clamp(0.65rem,1.5vh,1rem)]' : 'mt-[clamp(0.9rem,2.2vh,1.45rem)]'
                }`}
              >
                <div className="flex-grow border-t border-[#e5e7eb] dark:border-surface-container-high" />
                <span className="flex-shrink-0 mx-3 text-[clamp(0.72rem,min(0.82vw,1.55vh),0.8rem)] text-on-secondary-fixed-variant dark:text-on-surface-variant">
                  Or continue with
                </span>
                <div className="flex-grow border-t border-[#e5e7eb] dark:border-surface-container-high" />
              </div>

              {/* Circular Social Auth Buttons */}
              <div
                className={`flex items-center justify-center gap-4 ${
                  view === 'register' ? 'mt-[clamp(0.55rem,1.3vh,0.85rem)]' : 'mt-[clamp(0.75rem,1.7vh,1.1rem)]'
                }`}
              >
                <GoogleLogin
                  iconOnly
                  label="Continue with Google"
                  className="min-h-0 min-w-0 w-[clamp(2.5rem,4.9vh,2.85rem)] h-[clamp(2.5rem,4.9vh,2.85rem)] rounded-full bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant flex items-center justify-center shadow-sm hover:border-primary hover:shadow-md transition cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleGithubLogin}
                  disabled={loading}
                  aria-label="Continue with GitHub"
                  title="Continue with GitHub"
                  className="min-h-0 min-w-0 w-[clamp(2.5rem,4.9vh,2.85rem)] h-[clamp(2.5rem,4.9vh,2.85rem)] rounded-full bg-white dark:bg-surface-container border border-[#e5e7eb] dark:border-outline-variant text-slate-900 dark:text-on-surface flex items-center justify-center shadow-sm hover:border-primary hover:shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
                    />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default AccountSwitcher;
