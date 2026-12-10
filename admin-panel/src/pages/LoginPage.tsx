import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Factory,
  KeyRound,
  Lock,
  PackageCheck,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';

export type LoginRole = 'admin' | 'buyer' | 'vendor';
type AuthMode = 'login' | 'register' | 'forgot';

export interface AuthSession {
  role: LoginRole;
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    hospitalName?: string | null;
    companyName?: string | null;
  };
}

interface Props {
  onLoginSuccess: (session: AuthSession) => void;
}

const AUTH_BASE =
  (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1/admin').replace(
    /\/admin\/?$/,
    '',
  );

const ROLE_CONFIG: Record<
  LoginRole,
  {
    label: string;
    defaultEmail: string;
    defaultPassword: string;
    icon: any;
  }
> = {
  admin: {
    label: 'Admin',
    defaultEmail: 'admin@medtech.com',
    defaultPassword: 'Admin@123!',
    icon: ShieldCheck,
  },
  buyer: {
    label: 'Buyer',
    defaultEmail: 'kavitha.reddy@apollohospitals.org',
    defaultPassword: 'Password123!',
    icon: Building2,
  },
  vendor: {
    label: 'Vendor',
    defaultEmail: 'sales@medcorediagnostics.in',
    defaultPassword: 'Password123!',
    icon: Factory,
  },
};

export function LoginPage({ onLoginSuccess }: Props) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [role, setRole] = useState<LoginRole>('admin');
  const [regRole, setRegRole] = useState<'buyer' | 'vendor'>('buyer');

  // Login state
  const [email, setEmail] = useState(ROLE_CONFIG.admin.defaultEmail);
  const [password, setPassword] = useState(ROLE_CONFIG.admin.defaultPassword);
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Status
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  function selectRole(nextRole: LoginRole) {
    setRole(nextRole);
    setEmail(ROLE_CONFIG[nextRole].defaultEmail);
    setPassword(ROLE_CONFIG[nextRole].defaultPassword);
    setError('');
    setInfo('');
  }

  function switchMode(next: AuthMode) {
    setMode(next);
    setError('');
    setInfo('');
    setForgotStep(1);
    setShowPassword(false);
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (role === 'admin') {
        const res = await adminApi.login(email, password);
        onLoginSuccess({ role: 'admin', token: res.token, user: res.admin });
      } else {
        const res = await fetch(`${AUTH_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Invalid email or password.');
        }
        const user = data?.data?.user;
        const accessToken = data?.data?.tokens?.accessToken;
        if (!user || !accessToken) {
          throw new Error('Unexpected login response.');
        }
        if (user.role !== role) {
          throw new Error(
            `This account is registered as a ${user.role}. Please switch to the ${user.role} tab.`,
          );
        }
        onLoginSuccess({ role, token: accessToken, user });
      }
    } catch (err: any) {
      setError(err.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    try {
      const endpoint =
        regRole === 'buyer' ? '/auth/register/buyer' : '/auth/register/vendor';
      const payload =
        regRole === 'buyer'
          ? {
              hospitalName: String(fd.get('hospitalName') || '').trim(),
              name: String(fd.get('name') || '').trim(),
              email: String(fd.get('email') || '').trim(),
              phone: String(fd.get('phone') || '').trim(),
              address: String(fd.get('address') || '').trim(),
              hospitalRegNo: String(fd.get('hospitalRegNo') || '').trim(),
              bedCount: Number(fd.get('bedCount') || 100),
              password: String(fd.get('password') || ''),
            }
          : {
              companyName: String(fd.get('companyName') || '').trim(),
              businessType: String(fd.get('businessType') || 'Manufacturer'),
              name: String(fd.get('name') || '').trim(),
              email: String(fd.get('email') || '').trim(),
              phone: String(fd.get('phone') || '').trim(),
              address: String(fd.get('address') || '').trim(),
              gstin: String(fd.get('gstin') || '').trim(),
              certifications: String(fd.get('certifications') || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              password: String(fd.get('password') || ''),
            };

      const res = await fetch(`${AUTH_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Registration failed.');
      }

      const user = data?.data?.user;
      const accessToken = data?.data?.tokens?.accessToken;
      if (user && accessToken && user.isVerified) {
        onLoginSuccess({ role: regRole, token: accessToken, user });
      } else {
        setInfo(
          data.message ||
            'Account created! Please sign in once verified by Admin.',
        );
        switchMode('login');
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotStep1(e: FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${AUTH_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Unable to send reset instructions.');
      }
      setInfo(
        '6-digit reset OTP generated. Check your email (or backend terminal logs in dev mode).',
      );
      setForgotStep(2);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotStep2(e: FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${AUTH_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          resetToken: resetOtp.trim(),
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Invalid or expired reset OTP.');
      }
      setInfo('Password reset successfully! Please sign in with your new password.');
      setEmail(forgotEmail.trim());
      setPassword(newPassword);
      setMode('login');
      setForgotStep(1);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-[#061526] via-[#102746] to-[#006978] text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-cyan-400/15 blur-3xl animate-float-slow" />
        <div className="absolute -left-24 -bottom-24 w-96 h-96 rounded-full bg-[#E99A27]/15 blur-3xl animate-float-reverse" />

        {/* Ambient Dark-theme Glass Bubbles */}
        <DarkGlassBubble size={80} tint="#22D3EE" top="8%" right="10%" animationClass="animate-bubble-float-2" />
        <DarkGlassBubble size={52} tint="#34D399" bottom="30%" right="8%" animationClass="animate-bubble-float-3" />
        <DarkGlassBubble size={64} tint="#FBBF24" bottom="10%" left="18%" animationClass="animate-bubble-float-1" />
        <DarkGlassBubble size={36} tint="#22D3EE" top="42%" left="6%" animationClass="animate-bubble-float-1" />

        <div className="relative flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-[6px] bg-white p-1.5 shadow-lg">
            <img
              src="/logo.jpg"
              alt="MED TECH"
              className="w-full h-full object-contain rounded-[4px]"
            />
          </div>
          <div>
            <div className="text-xl font-extrabold tracking-tight">MED TECH</div>
            <div className="text-xs text-cyan-300 font-medium">
              Medical Equipment Procurement Platform
            </div>
          </div>
        </div>

        <div className="relative space-y-6 max-w-md">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Trusted Healthcare Supply Chain Portal
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Connect NABH-verified hospitals with certified medical device OEMs
            and distributors in one unified platform.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-1">
            {[
              {
                icon: Building2,
                title: 'Hospital Buyers',
                desc: 'Publish RFQs, compare vendor bids, and track orders.',
              },
              {
                icon: PackageCheck,
                title: 'Medical Vendors',
                desc: 'List certified devices, submit quotes, and manage dispatches.',
              },
              {
                icon: ShieldCheck,
                title: 'Platform Governance',
                desc: 'KYC approvals, catalog compliance, and escrow settlements.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 p-3.5 rounded-[6px] bg-white/5 border border-white/10"
              >
                <item.icon className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-white">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-xs text-slate-400">
          © {new Date().getFullYear()} MED TECH
        </div>
      </div>

      {/* Right Auth Card with Soft Mint-Cyan Gradient & Floating Medical Bubbles */}
      <div className="flex items-center justify-center p-6 sm:p-10 relative overflow-hidden bg-gradient-to-b from-[#E0F4F4] via-[#E7F3F8] to-[#DFEDF7]">
        {/* Soft Ambient Radial Glows */}
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#078F91]/12 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-[#FBBF24]/10 blur-3xl pointer-events-none" />

        {/* Floating Translucent Medical Glass Bubbles (matching mobile app AuthBackdrop) */}
        {/* Bubble 1: Upper-left subtle frosted teal bubble */}
        <GlassBubble size={96} tint="#078F91" top="3%" left="4%" animationClass="animate-bubble-float-1" />
        {/* Bubble 2: Upper-right soft light amber bubble */}
        <GlassBubble size={76} tint="#FBBF24" top="6%" right="5%" animationClass="animate-bubble-float-2" />
        {/* Bubble 3: Mid-left floating ice-cyan bubble */}
        <GlassBubble size={46} tint="#38BDF8" top="36%" left="4%" animationClass="animate-bubble-float-3" />
        {/* Bubble 4: Mid-right floating mint bubble */}
        <GlassBubble size={52} tint="#078F91" top="54%" right="5%" animationClass="animate-bubble-float-1" />
        {/* Bubble 5: Lower-left perimeter bubble */}
        <GlassBubble size={102} tint="#38BDF8" bottom="7%" left="3%" animationClass="animate-bubble-float-2" />
        {/* Bubble 6: Lower-left tiny amber pearl bubble */}
        <GlassBubble size={38} tint="#FBBF24" bottom="18%" left="15%" animationClass="animate-bubble-float-3" />
        {/* Bubble 7: Lower-right corner bubble */}
        <GlassBubble size={88} tint="#078F91" bottom="4%" right="4%" animationClass="animate-bubble-float-1" />
        {/* Bubble 8: Tiny pearl bubble upper-right */}
        <GlassBubble size={32} tint="#38BDF8" top="20%" right="12%" animationClass="animate-bubble-float-2" />
        {/* Bubble 9: Pearl bubble upper-left inner */}
        <GlassBubble size={44} tint="#078F91" top="15%" left="18%" animationClass="animate-bubble-float-3" />
        {/* Bubble 10: Pearl bubble lower-right inner */}
        <GlassBubble size={36} tint="#FBBF24" bottom="26%" right="15%" animationClass="animate-bubble-float-2" />

        <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl shadow-teal-950/10 border border-white/80 p-7 sm:p-8 animate-modal-pop">
          <div className="flex flex-col items-center mb-5">
            <div className="w-16 h-16 rounded-[6px] bg-white shadow-md ring-2 ring-teal-500/15 p-1.5">
              <img
                src="/logo.jpg"
                alt="MED TECH Logo"
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          {info && (
            <div className="mb-4 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-[6px] px-3.5 py-2.5">
              {info}
            </div>
          )}

          {/* MODE 1: SIGN IN */}
          {mode === 'login' && (
            <>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[6px] bg-slate-100 mb-5">
                {(['admin', 'buyer', 'vendor'] as LoginRole[]).map((r) => {
                  const item = ROLE_CONFIG[r];
                  const active = role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => selectRole(r)}
                      className={`py-2 px-2 rounded-[6px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition btn-press ${
                        active
                          ? 'bg-[#102746] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <item.icon className="w-3.5 h-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-[6px] border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#078F91] focus:ring-2 focus:ring-teal-500/15 outline-none text-sm transition"
                    placeholder="Enter your email"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        switchMode('forgot');
                      }}
                      className="text-xs font-semibold text-[#078F91] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-[6px] border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#078F91] focus:ring-2 focus:ring-teal-500/15 outline-none text-sm transition"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-[6px] px-3.5 py-2.5">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-[6px] bg-gradient-to-r from-[#102746] via-[#078F91] to-[#00A8B5] hover:opacity-95 disabled:opacity-60 text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 btn-press"
                >
                  <Lock className="w-4 h-4" />
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
                New to MED TECH?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold text-[#078F91] hover:underline inline-flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Create Account
                </button>
              </div>
            </>
          )}

          {/* MODE 2: CREATE ACCOUNT (BUYER / VENDOR) */}
          {mode === 'register' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
                <span className="text-xs font-bold text-slate-900">
                  Create Account
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[6px] bg-slate-100 mb-4">
                <button
                  type="button"
                  onClick={() => setRegRole('buyer')}
                  className={`py-2 rounded-[6px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                    regRole === 'buyer'
                      ? 'bg-[#102746] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" /> Hospital Buyer
                </button>
                <button
                  type="button"
                  onClick={() => setRegRole('vendor')}
                  className={`py-2 rounded-[6px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                    regRole === 'vendor'
                      ? 'bg-[#102746] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Factory className="w-3.5 h-3.5" /> Medical Vendor
                </button>
              </div>

              <form
                onSubmit={handleRegisterSubmit}
                className="space-y-3 text-xs max-h-[55vh] overflow-y-auto pr-1"
              >
                {regRole === 'buyer' ? (
                  <>
                    <input
                      name="hospitalName"
                      required
                      placeholder="Hospital Name"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        name="hospitalRegNo"
                        required
                        placeholder="Hospital Reg No (NABH/State)"
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                      />
                      <input
                        name="bedCount"
                        type="number"
                        min="1"
                        required
                        placeholder="Bed Count (e.g. 350)"
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        name="companyName"
                        required
                        placeholder="Company Name"
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                      />
                      <select
                        name="businessType"
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none bg-white"
                      >
                        <option value="Manufacturer">Manufacturer</option>
                        <option value="Authorized Distributor">
                          Authorized Distributor
                        </option>
                        <option value="Dealer / Reseller">
                          Dealer / Reseller
                        </option>
                        <option value="Importer">Importer</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        name="gstin"
                        required
                        placeholder="15-digit GSTIN"
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                      />
                      <input
                        name="certifications"
                        placeholder="ISO 13485, CDSCO, CE"
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                      />
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    name="name"
                    required
                    placeholder="Contact Person Name"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                  <input
                    name="phone"
                    required
                    placeholder="Phone (+91...)"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>

                <input
                  name="email"
                  type="email"
                  required
                  placeholder="Official Email Address"
                  className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                />

                <input
                  name="address"
                  required
                  placeholder={
                    regRole === 'buyer'
                      ? 'Hospital Full Address & Pincode'
                      : 'Warehouse / Company Address'
                  }
                  className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                />

                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Password (min 8 characters)"
                    className="w-full pl-3 pr-9 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {error && (
                  <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-[6px] px-3 py-2">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-[6px] bg-gradient-to-r from-[#102746] via-[#078F91] to-[#00A8B5] text-white font-semibold text-xs shadow-md flex items-center justify-center gap-1.5 btn-press"
                >
                  <UserPlus className="w-4 h-4" />
                  {loading
                    ? 'Creating Account...'
                    : regRole === 'buyer'
                      ? 'Create Hospital Account'
                      : 'Create Vendor Account'}
                </button>
              </form>
            </div>
          )}

          {/* MODE 3: FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
                <span className="text-xs font-bold text-slate-900">
                  Reset Password
                </span>
              </div>

              {forgotStep === 1 ? (
                <form onSubmit={handleForgotStep1} className="space-y-4">
                  <p className="text-xs text-slate-500">
                    Enter your registered email address and we will generate a
                    6-digit recovery OTP.
                  </p>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full px-3.5 py-2.5 rounded-[6px] border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#078F91] outline-none text-sm"
                  />
                  {error && (
                    <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-[6px] px-3 py-2">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-[6px] bg-[#102746] hover:opacity-95 text-white font-semibold text-xs flex items-center justify-center gap-1.5 btn-press"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading ? 'Sending OTP...' : 'Send Reset OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleForgotStep2} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      6-Digit Reset OTP
                    </label>
                    <input
                      required
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value)}
                      placeholder="e.g. 893421"
                      className="w-full px-3 py-2.5 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 characters"
                        className="w-full pl-3 pr-9 py-2.5 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  {error && (
                    <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-[6px] px-3 py-2">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white font-semibold flex items-center justify-center gap-1.5 btn-press"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading ? 'Updating Password...' : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface GlassBubbleProps {
  size: number;
  tint?: string;
  top?: string | number;
  bottom?: string | number;
  left?: string | number;
  right?: string | number;
  animationClass?: string;
  opacity?: number;
}

/**
 * Translucent 3D-styled medical glass bubble with specular reflections
 * matching the MedTech mobile app's AuthBackdrop.
 */
function GlassBubble({
  size,
  tint = '#078F91',
  top,
  bottom,
  left,
  right,
  animationClass = 'animate-bubble-float-1',
  opacity = 0.9,
}: GlassBubbleProps) {
  return (
    <div
      className={`absolute pointer-events-none rounded-full ${animationClass}`}
      style={{
        width: size,
        height: size,
        top,
        bottom,
        left,
        right,
        opacity,
        background: `radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.92) 0%, ${tint}16 60%, ${tint}04 100%)`,
        border: '1.4px solid rgba(255, 255, 255, 0.95)',
        boxShadow: `0 8px 24px -4px ${tint}18, inset 0 2px 4px rgba(255, 255, 255, 0.85)`,
      }}
    >
      {/* Primary specular highlight shine */}
      <div
        className="absolute rounded-full bg-white/95"
        style={{
          top: size * 0.14,
          left: size * 0.16,
          width: size * 0.28,
          height: size * 0.18,
          transform: 'rotate(-25deg)',
          filter: 'blur(0.3px)',
        }}
      />
      {/* Secondary subtle edge reflection */}
      <div
        className="absolute rounded-full bg-white/60"
        style={{
          bottom: size * 0.14,
          right: size * 0.18,
          width: size * 0.16,
          height: size * 0.10,
          transform: 'rotate(-25deg)',
        }}
      />
    </div>
  );
}

/**
 * Ambient dark-theme glowing glass bubble for the brand panel.
 */
function DarkGlassBubble({
  size,
  tint = '#22D3EE',
  top,
  bottom,
  left,
  right,
  animationClass = 'animate-bubble-float-1',
}: GlassBubbleProps) {
  return (
    <div
      className={`absolute pointer-events-none rounded-full ${animationClass}`}
      style={{
        width: size,
        height: size,
        top,
        bottom,
        left,
        right,
        background: `radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.25) 0%, ${tint}22 55%, ${tint}08 100%)`,
        border: '1.2px solid rgba(255, 255, 255, 0.35)',
        boxShadow: `0 6px 20px -2px ${tint}30, inset 0 2px 4px rgba(255, 255, 255, 0.3)`,
      }}
    >
      <div
        className="absolute rounded-full bg-white/70"
        style={{
          top: size * 0.14,
          left: size * 0.16,
          width: size * 0.28,
          height: size * 0.18,
          transform: 'rotate(-25deg)',
        }}
      />
      <div
        className="absolute rounded-full bg-white/35"
        style={{
          bottom: size * 0.14,
          right: size * 0.18,
          width: size * 0.16,
          height: size * 0.10,
          transform: 'rotate(-25deg)',
        }}
      />
    </div>
  );
}
