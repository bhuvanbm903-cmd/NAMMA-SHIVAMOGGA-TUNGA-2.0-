import React, { useState } from 'react';
import { CIVIC_HELPLINES } from '@/data/seed/agencies';
import { SHIVAMOGGA_WARDS } from '@/data/seed/wards35';
import { authClient, BilingualAuthError } from '@/data/security/AuthClientService';
import type { AppLanguage } from '@/domain/models/types';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import { IOSSheet, LargeTitleScaffold, SquircleCard, triggerHaptic } from '@/ui/design-system/IosPrimitives';

type AuthMode = 'login' | 'signup' | 'forgot';
type PortalTab = 'citizen' | 'admin' | 'department';

const SHIVAMOGGA_DEPARTMENTS = [
  { id: 'ENGINEERING_ROADS', label: 'Engineering / Roads' },
  { id: 'SOLID_WASTE', label: 'Solid Waste' },
  { id: 'STREETLIGHTS', label: 'Streetlights' },
  { id: 'WATER_SUPPLY_UGD', label: 'Water Supply and UGD' },
  { id: 'STORM_WATER', label: 'Storm Water' },
  { id: 'HEALTH', label: 'Health' },
  { id: 'ANIMAL_CONTROL', label: 'Animal Control' },
  { id: 'PARKS', label: 'Parks' },
  { id: 'TOWN_PLANNING', label: 'Town Planning' },
  { id: 'REVENUE', label: 'Revenue' },
  { id: 'MESCOM', label: 'MESCOM' },
];

export const ForcePasswordChangeView: React.FC = () => {
  const { session, signIn, signOut, showToast } = useAppState();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await authClient.changePassword({ currentPassword, newPassword, confirmPassword });
      triggerHaptic('success');
      showToast('Password updated. Welcome!');
      if (session) {
        signIn({ ...session, mustChangePassword: false });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <LargeTitleScaffold title="Set New Password">
      <SquircleCard testId="force-password-change-card">
        <h2 className="ios-headline" style={{ marginBottom: 6 }}>
          First-Time Password Update Required
        </h2>
        <p className="ios-caption" style={{ color: 'var(--label-secondary)', marginBottom: 12 }}>
          Signed in as <strong>@{session?.username}</strong>. Replace your temporary administrator password before continuing.
        </p>
        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="password"
            required
            placeholder="Temporary Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            style={{ padding: 11, borderRadius: 12, border: '0.5px solid var(--separator)' }}
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New Password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            style={{ padding: 11, borderRadius: 12, border: '0.5px solid var(--separator)' }}
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            style={{ padding: 11, borderRadius: 12, border: '0.5px solid var(--separator)' }}
          />
          {error && <div className="ios-caption" style={{ color: '#FF3B30', fontWeight: 600 }}>{error}</div>}
          <button
            type="submit"
            disabled={busy}
            style={{ border: 'none', borderRadius: 12, padding: 13, background: '#007AFF', color: '#fff', fontWeight: 700 }}
          >
            {busy ? 'Updating...' : 'Update Password & Continue'}
          </button>
          <button
            type="button"
            onClick={() => signOut()}
            style={{ border: '0.5px solid var(--separator)', borderRadius: 12, padding: 11, background: 'var(--bg-grouped)', fontWeight: 600 }}
          >
            Log Out
          </button>
        </form>
      </SquircleCard>
    </LargeTitleScaffold>
  );
};

export const OnboardingView: React.FC = () => {
  const { language, setLanguage } = useTranslation();
  const { signIn, setConsent, consent, showToast } = useAppState();

  const [portalTab, setPortalTab] = useState<PortalTab>('citizen');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('ENGINEERING_ROADS');
  const [mode, setMode] = useState<AuthMode>('login');
  const [isAdminPortal, setIsAdminPortal] = useState(false);

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Citizen Sign Up form
  const [fullName, setFullName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [wardId, setWardId] = useState(12);
  const [signupPwd, setSignupPwd] = useState('');
  const [signupConfirmPwd, setSignupConfirmPwd] = useState('');
  const [signupOtp, setSignupOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);

  // Forgot password via server console OTP
  const [forgotTarget, setForgotTarget] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPwd, setForgotNewPwd] = useState('');
  const [forgotConfirmPwd, setForgotConfirmPwd] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const [errorMsg, setErrorMsg] = useState<{ en: string; kn: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const ensureConsent = () => {
    if (!consent.accepted) {
      setConsent({ ...consent, accepted: true, acceptedAtEpoch: Date.now() });
    }
  };

  const handleError = (err: unknown) => {
    triggerHaptic('warning');
    if (err instanceof BilingualAuthError) {
      setErrorMsg({ en: err.messageEn, kn: err.messageKn });
    } else if (err instanceof Error) {
      setErrorMsg({ en: err.message, kn: 'ದೋಷ ಸಂಭವಿಸಿದೆ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.' });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const userSession = await authClient.loginWithUsernamePassword({
        username,
        password,
        portalTab,
        departmentId: portalTab === 'department' ? selectedDepartment : undefined,
        adminWeb: portalTab === 'admin' || isAdminPortal,
      });
      const dbRole = String(userSession.role).toLowerCase();
      if (portalTab === 'admin' && !['super_admin', 'commissioner', 'commissioner_admin'].includes(dbRole)) {
        await authClient.logoutCurrent();
        setErrorMsg({
          en: 'This portal requires an Admin or Commissioner account.',
          kn: 'ಈ ಪೋರ್ಟಲ್‌ಗೆ ಆಡಳಿತಾಧಿಕಾರಿ ಖಾತೆ ಅಗತ್ಯವಿದೆ.',
        });
        return;
      }
      if (portalTab === 'department' && ['citizen'].includes(dbRole)) {
        await authClient.logoutCurrent();
        setErrorMsg({
          en: 'Staff account required for Department portal. Citizens must use the Citizen tab.',
          kn: 'ಇಲಾಖಾ ಪೋರ್ಟಲ್‌ಗೆ ಸಿಬ್ಬಂದಿ ಖಾತೆ ಅಗತ್ಯವಿದೆ.',
        });
        return;
      }
      ensureConsent();
      triggerHaptic('success');
      signIn(userSession);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestSignupOtp = async () => {
    setErrorMsg(null);
    if (!phone.trim()) {
      setErrorMsg({ en: 'Enter mobile number first.', kn: 'ದಯವಿಟ್ಟು ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.' });
      return;
    }
    try {
      await authClient.requestOtp(phone.trim(), 'signup');
      setOtpRequested(true);
      triggerHaptic('success');
      showToast('OTP printed in server console.');
    } catch (err) {
      handleError(err);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const userSession = await authClient.signupWithOtp({
        fullName,
        username: signupUsername,
        mobileNumber: phone,
        wardId,
        otp: signupOtp.trim() || undefined,
        password: signupPwd,
        confirmPassword: signupConfirmPwd,
      });
      ensureConsent();
      triggerHaptic('success');
      signIn(userSession);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSendForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await authClient.requestForgotPasswordOtp(forgotTarget);
      setForgotSent(true);
      showToast('If account exists, OTP printed in server console.');
    } catch (err) {
      handleError(err);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      await authClient.resetPasswordViaOtp({
        usernameOrMobile: forgotTarget,
        otp: forgotOtp,
        newPassword: forgotNewPwd,
        confirmPassword: forgotConfirmPwd,
      });
      triggerHaptic('success');
      showToast('Password reset successful. Please log in.');
      setMode('login');
      setForgotSent(false);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    color: '#AAB4CC',
    marginBottom: 5,
  };

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 12px',
    borderRadius: 10,
    border: '1px solid rgba(170, 180, 204, 0.28)',
    background: '#121728',
    color: '#FFFFFF',
    fontSize: 14,
    outline: 'none',
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: '#0F1424',
        color: '#FFFFFF',
        overflowY: 'auto',
      }}
    >
      <div style={{ height: 4, background: '#2F6FDB', flexShrink: 0 }} />

      <header
        style={{
          background: '#13192D',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(170, 180, 204, 0.14)',
          zIndex: 5,
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#FFFFFF' }}>Smart Shivamogga</div>
          <div style={{ fontSize: 11, color: '#AAB4CC' }}>ನಮ್ಮ ಶಿವಮೊಗ್ಗ • Civic Services Portal</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 2, background: '#1C2237', padding: 2, borderRadius: 999 }}>
            {(['kn', 'en', 'hi'] as AppLanguage[]).map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => setLanguage(lng)}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '3px 7px',
                  fontSize: 10,
                  fontWeight: 700,
                  background: language === lng ? '#2F6FDB' : 'transparent',
                  color: language === lng ? '#FFFFFF' : '#AAB4CC',
                  cursor: 'pointer',
                }}
              >
                {lng === 'kn' ? 'ಕ' : lng === 'hi' ? 'हि' : 'EN'}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="header-login-btn"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            style={{
              border: 'none',
              borderRadius: 8,
              padding: '7px 14px',
              background: '#10C98F',
              color: '#0A1914',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Login
          </button>
        </div>
      </header>

      <svg
        viewBox="0 0 400 220"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          height: '46%',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        <path d="M0,75 C95,15 190,130 295,68 C345,38 378,52 400,66 L400,220 L0,220 Z" fill="#2F6FDB" opacity="0.28" />
        <path d="M0,120 C110,60 220,165 330,98 C365,78 385,90 400,102 L400,220 L0,220 Z" fill="#2F6FDB" opacity="0.46" />
      </svg>

      <main style={{ position: 'relative', zIndex: 2, padding: '18px 16px 78px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section
          style={{
            background: '#1C2237',
            borderRadius: 18,
            padding: '18px 16px',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.35)',
            border: '1px solid rgba(170, 180, 204, 0.14)',
          }}
        >
          <h1 style={{ fontSize: 19, fontWeight: 700, color: '#FFFFFF', margin: '0 0 14px' }}>
            {mode === 'signup' ? 'Citizen Sign Up' : mode === 'forgot' ? 'Reset Password' : 'Welcome – please login'}
          </h1>

          {/* 3 Portal Tabs: Citizen, Admin, Department */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 14 }}>
            {(
              [
                { id: 'citizen', label: 'Citizen' },
                { id: 'admin', label: 'Admin' },
                { id: 'department', label: 'Department' },
              ] as { id: PortalTab; label: string }[]
            ).map((tab) => {
              const active = portalTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`role-tab-${tab.id}`}
                  onClick={() => {
                    triggerHaptic('selection');
                    setPortalTab(tab.id);
                    setIsAdminPortal(tab.id === 'admin');
                    if (tab.id !== 'citizen' && mode === 'signup') {
                      setMode('login');
                    }
                    setErrorMsg(null);
                  }}
                  style={{
                    borderRadius: 10,
                    padding: '9px 6px',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: active ? '#2F6FDB' : 'transparent',
                    color: '#FFFFFF',
                    border: active ? '1px solid #2F6FDB' : '1px solid rgba(170, 180, 204, 0.45)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {portalTab === 'citizen' && mode !== 'forgot' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                data-testid="auth-mode-login"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                style={{
                  borderRadius: 9,
                  padding: '7px 6px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mode === 'login' ? 'rgba(16, 201, 143, 0.2)' : 'transparent',
                  color: mode === 'login' ? '#10C98F' : '#AAB4CC',
                  border: mode === 'login' ? '1px solid #10C98F' : '1px solid rgba(170, 180, 204, 0.25)',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                data-testid="auth-mode-signup"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                }}
                style={{
                  borderRadius: 9,
                  padding: '7px 6px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mode === 'signup' ? 'rgba(16, 201, 143, 0.2)' : 'transparent',
                  color: mode === 'signup' ? '#10C98F' : '#AAB4CC',
                  border: mode === 'signup' ? '1px solid #10C98F' : '1px solid rgba(170, 180, 204, 0.25)',
                }}
              >
                Citizen Sign Up
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              data-testid="login-error-alert"
              style={{
                marginBottom: 12,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(255, 59, 48, 0.16)',
                border: '1px solid rgba(255, 59, 48, 0.5)',
                color: '#FFD2CF',
                fontSize: 12,
              }}
            >
              <div style={{ fontWeight: 700 }}>{errorMsg.en}</div>
              <div style={{ opacity: 0.9, marginTop: 2 }}>{errorMsg.kn}</div>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={(e) => void handleLogin(e)} autoComplete="on" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {portalTab === 'department' && (
                <div>
                  <label htmlFor="dept-select" style={labelStyle}>Department</label>
                  <select
                    id="dept-select"
                    data-testid="dept-select"
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    style={fieldStyle}
                  >
                    {SHIVAMOGGA_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="login-username" style={labelStyle}>
                  {portalTab === 'department' ? 'Staff Username / Employee ID' : portalTab === 'admin' ? 'Admin Username' : 'Username'}
                </label>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  data-testid="login-username-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={portalTab === 'admin' ? 'Enter admin username' : portalTab === 'department' ? 'Enter staff username' : 'Enter username'}
                  style={fieldStyle}
                />
              </div>
              <div>
                <label htmlFor="login-password" style={labelStyle}>Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-password"
                    name="password"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    data-testid="login-password-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    style={{ ...fieldStyle, paddingRight: 54 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      color: '#AAB4CC',
                      fontSize: 11,
                      cursor: 'pointer',
                    }}
                  >
                    {showPwd ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                data-testid="login-submit-btn"
                style={{
                  width: '100%',
                  border: 'none',
                  borderRadius: 10,
                  padding: '12px',
                  background: '#2F6FDB',
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {busy
                  ? 'Signing in...'
                  : portalTab === 'admin'
                    ? 'Login as Admin'
                    : portalTab === 'department'
                      ? 'Login to Department'
                      : 'Login'}
              </button>

              <button
                type="button"
                data-testid="demo-quick-fill-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  setUsername('BHUVAN_BM');
                  setPassword('12345678');
                  setErrorMsg(null);
                }}
                style={{
                  width: '100%',
                  border: '1px solid rgba(16, 201, 143, 0.5)',
                  borderRadius: 10,
                  padding: '9px 12px',
                  background: 'rgba(16, 201, 143, 0.12)',
                  color: '#10C98F',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Use demo login
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setErrorMsg(null);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#10C98F',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Forgot password? Reset via OTP
              </button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={(e) => void handleSignup(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={labelStyle}>Full Name</label>
                <input required data-testid="reg-name-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ananya Kulkarni" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Username (unique, case-insensitive)</label>
                <input required data-testid="reg-username-input" value={signupUsername} onChange={(e) => setSignupUsername(e.target.value)} placeholder="ananya_smg" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Mobile Number</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input required data-testid="reg-mobile-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9845012345" style={fieldStyle} />
                  <button
                    type="button"
                    onClick={() => void handleRequestSignupOtp()}
                    style={{ border: 'none', borderRadius: 10, padding: '0 12px', background: '#10C98F', color: '#0A1914', fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}
                  >
                    Send OTP
                  </button>
                </div>
              </div>
              {otpRequested && (
                <div>
                  <label style={labelStyle}>OTP (check server console)</label>
                  <input data-testid="reg-otp-input" value={signupOtp} onChange={(e) => setSignupOtp(e.target.value)} placeholder="6-digit OTP" style={fieldStyle} />
                </div>
              )}
              <div>
                <label style={labelStyle}>Ward / Area</label>
                <select value={wardId} onChange={(e) => setWardId(Number(e.target.value))} style={fieldStyle}>
                  {SHIVAMOGGA_WARDS.map((w) => (
                    <option key={w.wardId} value={w.wardId}>Ward {w.wardId} • {w.nameEn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Password (min 8 characters)</label>
                <input type="password" required minLength={8} data-testid="reg-password-input" value={signupPwd} onChange={(e) => setSignupPwd(e.target.value)} placeholder="••••••••" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Confirm Password</label>
                <input type="password" required minLength={8} data-testid="reg-confirm-input" value={signupConfirmPwd} onChange={(e) => setSignupConfirmPwd(e.target.value)} placeholder="••••••••" style={fieldStyle} />
              </div>
              <button
                type="submit"
                disabled={busy}
                data-testid="reg-submit-btn"
                style={{ width: '100%', border: 'none', borderRadius: 10, padding: '12px', background: '#10C98F', color: '#0A1914', fontSize: 14, fontWeight: 700 }}
              >
                {busy ? 'Creating Account...' : 'Create Citizen Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {!forgotSent ? (
                <form onSubmit={(e) => void handleSendForgotOtp(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <label style={labelStyle}>Username or Mobile</label>
                    <input required value={forgotTarget} onChange={(e) => setForgotTarget(e.target.value)} placeholder="username or +91..." style={fieldStyle} />
                  </div>
                  <button type="submit" style={{ border: 'none', borderRadius: 10, padding: 12, background: '#2F6FDB', color: '#fff', fontWeight: 700 }}>
                    Send Reset OTP
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleConfirmReset(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input required value={forgotOtp} onChange={(e) => setForgotOtp(e.target.value)} placeholder="6-digit OTP from server console" style={fieldStyle} />
                  <input type="password" minLength={8} required value={forgotNewPwd} onChange={(e) => setForgotNewPwd(e.target.value)} placeholder="New Password" style={fieldStyle} />
                  <input type="password" minLength={8} required value={forgotConfirmPwd} onChange={(e) => setForgotConfirmPwd(e.target.value)} placeholder="Confirm Password" style={fieldStyle} />
                  <button type="submit" disabled={busy} style={{ border: 'none', borderRadius: 10, padding: 12, background: '#10C98F', color: '#0A1914', fontWeight: 700 }}>
                    Reset Password
                  </button>
                </form>
              )}
              <button type="button" onClick={() => setMode('login')} style={{ border: 'none', background: 'transparent', color: '#AAB4CC', fontSize: 12 }}>
                Back to Login
              </button>
            </div>
          )}

          <div
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 8,
              borderLeft: '4px solid #F59E42',
              background: 'rgba(245, 158, 66, 0.1)',
              color: '#AAB4CC',
              fontSize: 12,
              lineHeight: 1.4,
            }}
          >
            Demo logins only. A live system needs server-side authentication.
          </div>
        </section>

        <footer style={{ textAlign: 'center', fontSize: 11, color: '#AAB4CC', lineHeight: 1.45, padding: '4px 12px' }}>
          Independent prototype. Not an official government website and not affiliated with any government body.
        </footer>
      </main>

      <button
        type="button"
        aria-label="Help and Helplines"
        data-testid="floating-help-btn"
        onClick={() => {
          triggerHaptic('selection');
          setHelpOpen(true);
        }}
        style={{
          position: 'absolute',
          right: 16,
          bottom: 16,
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: 'none',
          background: '#10C98F',
          color: '#0A1914',
          fontSize: 20,
          fontWeight: 800,
          boxShadow: '0 8px 24px rgba(16, 201, 143, 0.42)',
          cursor: 'pointer',
          zIndex: 10,
        }}
      >
        ?
      </button>

      <IOSSheet open={helpOpen} onClose={() => setHelpOpen(false)} title="Shivamogga Helplines & Security" detent="medium">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-card)', border: '0.5px solid var(--hairline)' }}>
            <div className="ios-headline" style={{ marginBottom: 6 }}>Demo Login Credentials</div>
            <div className="ios-caption" style={{ lineHeight: 1.5 }}>
              <strong>Citizen:</strong> <code>BHUVAN_BM</code> / <code>12345678</code><br />
              <strong>Admin:</strong> <code>BHUVAN_BM</code> / <code>12345678</code><br />
              <strong>All 11 Departments:</strong> <code>BHUVAN_BM</code> / <code>12345678</code>
            </div>
          </div>
          <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-card)', border: '0.5px solid var(--hairline)' }}>
            <div className="ios-headline" style={{ marginBottom: 6 }}>Helplines</div>
            {CIVIC_HELPLINES.slice(0, 4).map((hl) => (
              <div key={hl.id} className="ios-caption" style={{ marginBottom: 3 }}>
                <strong>{hl.badge}:</strong> {hl.number} — {hl.titleEn}
              </div>
            ))}
          </div>
        </div>
      </IOSSheet>
    </div>
  );
};
