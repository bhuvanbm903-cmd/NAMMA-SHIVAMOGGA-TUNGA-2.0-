import React, { useState } from 'react';
import { SHIVAMOGGA_WARDS } from '@/data/seed/wards35';
import { authClient, BilingualAuthError } from '@/data/security/AuthClientService';
import type { AppLanguage } from '@/domain/models/types';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import { LargeTitleScaffold, SquircleCard, triggerHaptic } from '@/ui/design-system/IosPrimitives';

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
    fontSize: 12.5,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.94)',
    marginBottom: 6,
  };

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 13px',
    borderRadius: 12,
    border: '1px solid rgba(255, 255, 255, 0.34)',
    background: 'rgba(255, 255, 255, 0.16)',
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: "'Inter', 'Poppins', 'Noto Sans Kannada', 'Noto Sans Devanagari', sans-serif",
    outline: 'none',
  };

  const iconWrapStyle: React.CSSProperties = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  };

  const leadingIconStyle: React.CSSProperties = {
    position: 'absolute',
    left: 12,
    pointerEvents: 'none',
    color: '#FFFFFF',
    opacity: 0.9,
    display: 'flex',
    alignItems: 'center',
  };

  const langIndex = language === 'kn' ? 0 : language === 'en' ? 1 : 2;
  const portalIndex = portalTab === 'citizen' ? 0 : portalTab === 'admin' ? 1 : 2;

  return (
    <div
      className="login-gh-root"
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        backgroundColor: '#1B4332',
        backgroundImage: "url('/login-bg.jpg'), linear-gradient(155deg, #2B5876 0%, #D97736 48%, #1B4332 100%)",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        color: '#FFFFFF',
        overflowY: 'auto',
        overflowX: 'hidden',
        fontFamily: "'Inter', 'Poppins', 'Noto Sans Kannada', 'Noto Sans Devanagari', sans-serif",
      }}
    >
      <style>{`
        .login-gh-root {
          scroll-behavior: smooth;
        }
        .login-gh-input::placeholder {
          color: rgba(255, 255, 255, 0.72);
        }
        .login-gh-input:focus-visible,
        .login-gh-btn:focus-visible {
          outline: 2px solid #A8D672;
          outline-offset: 2px;
        }
        .login-gh-input:focus {
          border-color: rgba(255, 255, 255, 0.8) !important;
          background: rgba(255, 255, 255, 0.22) !important;
        }
        .login-gh-btn {
          transition: transform 0.22s ease, filter 0.2s ease, opacity 0.2s ease;
        }
        .login-gh-btn:hover:not(:disabled) {
          filter: brightness(1.06);
        }
        .login-gh-btn:active:not(:disabled) {
          transform: scale(0.98);
        }
      `}</style>

      {/* Light dark overlay for readability */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(10, 18, 14, 0.34)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Translucent Navigation Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          background: 'rgba(15, 23, 18, 0.42)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.2)',
          zIndex: 10,
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#FFFFFF' }}>
            Smart Shivamogga
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.82)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ನಮ್ಮ ಶಿವಮೊಗ್ಗ • Civic Services Portal
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {/* Language Switcher (ಕ / EN / हि) */}
          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              width: 96,
              background: 'rgba(255, 255, 255, 0.14)',
              border: '1px solid rgba(255, 255, 255, 0.28)',
              padding: 2.5,
              borderRadius: 999,
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 2.5,
                bottom: 2.5,
                left: 2.5,
                width: 'calc((100% - 5px) / 3)',
                borderRadius: 999,
                background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.22)',
                transform: `translateX(${langIndex * 100}%)`,
                transition: 'transform 0.28s ease',
                pointerEvents: 'none',
              }}
            />
            {(['kn', 'en', 'hi'] as AppLanguage[]).map((lng) => (
              <button
                key={lng}
                type="button"
                className="login-gh-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  setLanguage(lng);
                }}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  border: 'none',
                  borderRadius: 999,
                  padding: '4px 0',
                  fontSize: 10.5,
                  fontWeight: 700,
                  background: 'transparent',
                  color: '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                {lng === 'kn' ? 'ಕ' : lng === 'hi' ? 'हि' : 'EN'}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="login-gh-btn"
            data-testid="header-login-btn"
            onClick={() => {
              triggerHaptic('selection');
              setMode('login');
              setErrorMsg(null);
            }}
            style={{
              border: '1px solid rgba(255, 255, 255, 0.35)',
              borderRadius: 999,
              padding: '6px 14px',
              background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: 12.5,
              cursor: 'pointer',
              textShadow: '0 1px 2px rgba(0, 0, 0, 0.22)',
            }}
          >
            Login
          </button>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 2, padding: '20px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section
          style={{
            background: 'rgba(255, 255, 255, 0.14)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.35)',
            borderRadius: 32,
            padding: '22px 18px',
            boxShadow: '0 18px 42px rgba(0, 0, 0, 0.28)',
          }}
        >
          <h1 style={{ fontSize: 20, fontWeight: 700, textAlign: 'center', color: '#FFFFFF', margin: '0 0 16px', textShadow: '0 1px 3px rgba(0, 0, 0, 0.2)' }}>
            {mode === 'signup' ? 'Citizen Sign Up' : mode === 'forgot' ? 'Reset Password' : 'Welcome – please login'}
          </h1>

          {/* 3 Portal Tabs: Translucent glass track with green gradient on selected tab */}
          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              padding: 3.5,
              borderRadius: 14,
              background: 'rgba(255, 255, 255, 0.12)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              marginBottom: 14,
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 3.5,
                bottom: 3.5,
                left: 3.5,
                width: 'calc((100% - 7px) / 3)',
                borderRadius: 11,
                background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)',
                boxShadow: '0 3px 10px rgba(0, 0, 0, 0.22)',
                transform: `translateX(${portalIndex * 100}%)`,
                transition: 'transform 0.3s ease',
                pointerEvents: 'none',
              }}
            />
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
                  className="login-gh-btn"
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
                    position: 'relative',
                    zIndex: 1,
                    border: 'none',
                    borderRadius: 11,
                    padding: '8px 4px',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: 'transparent',
                    color: active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)',
                    textShadow: active ? '0 1px 2px rgba(0, 0, 0, 0.2)' : 'none',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {portalTab === 'citizen' && mode !== 'forgot' && (
            <div
              style={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                padding: 3,
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.12)',
                border: '1px solid rgba(255, 255, 255, 0.24)',
                marginBottom: 15,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 3,
                  bottom: 3,
                  left: 3,
                  width: 'calc((100% - 6px) / 2)',
                  borderRadius: 9.5,
                  background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
                  transform: `translateX(${mode === 'signup' ? 100 : 0}%)`,
                  transition: 'transform 0.3s ease',
                  pointerEvents: 'none',
                }}
              />
              <button
                type="button"
                className="login-gh-btn"
                data-testid="auth-mode-login"
                onClick={() => {
                  triggerHaptic('selection');
                  setMode('login');
                  setErrorMsg(null);
                }}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  border: 'none',
                  borderRadius: 9.5,
                  padding: '7px 6px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: 'transparent',
                  color: mode === 'login' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className="login-gh-btn"
                data-testid="auth-mode-signup"
                onClick={() => {
                  triggerHaptic('selection');
                  setMode('signup');
                  setErrorMsg(null);
                }}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  border: 'none',
                  borderRadius: 9.5,
                  padding: '7px 6px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: 'transparent',
                  color: mode === 'signup' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)',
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
                padding: '11px 13px',
                borderRadius: 12,
                background: 'rgba(185, 28, 28, 0.45)',
                border: '1px solid rgba(254, 202, 202, 0.55)',
                color: '#FFFFFF',
                fontSize: 12.5,
              }}
            >
              <div style={{ fontWeight: 700 }}>{errorMsg.en}</div>
              <div style={{ opacity: 0.92, marginTop: 2 }}>{errorMsg.kn}</div>
            </div>
          )}

          {mode === 'login' && (
            <form key={`login-${portalTab}`} onSubmit={(e) => void handleLogin(e)} autoComplete="on" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {portalTab === 'department' && (
                <div>
                  <label htmlFor="dept-select" style={labelStyle}>Department</label>
                  <div style={iconWrapStyle}>
                    <span style={leadingIconStyle} aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1" />
                      </svg>
                    </span>
                    <select
                      id="dept-select"
                      data-testid="dept-select"
                      value={selectedDepartment}
                      onChange={(e) => setSelectedDepartment(e.target.value)}
                      className="login-gh-input"
                      style={{ ...fieldStyle, paddingLeft: 36 }}
                    >
                      {SHIVAMOGGA_DEPARTMENTS.map((d) => (
                        <option key={d.id} value={d.id} style={{ background: '#1B4332', color: '#FFFFFF' }}>{d.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <div>
                <label htmlFor="login-username" style={labelStyle}>
                  {portalTab === 'department' ? 'Staff Username / Employee ID' : portalTab === 'admin' ? 'Admin Username' : 'Username'}
                </label>
                <div style={iconWrapStyle}>
                  <span style={leadingIconStyle} aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 20c0-3.8 3.6-6 8-6s8 2.2 8 6" />
                    </svg>
                  </span>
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
                    className="login-gh-input"
                    style={{ ...fieldStyle, paddingLeft: 36 }}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="login-password" style={labelStyle}>Password</label>
                <div style={iconWrapStyle}>
                  <span style={leadingIconStyle} aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="11" width="16" height="9" rx="2.5" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                  </span>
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
                    className="login-gh-input"
                    style={{ ...fieldStyle, paddingLeft: 36, paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    className="login-gh-btn"
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPwd((s) => !s)}
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      borderRadius: 8,
                      padding: 5,
                      background: 'transparent',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {showPwd ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="login-gh-btn"
                data-testid="login-submit-btn"
                style={{
                  width: '100%',
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                  borderRadius: 12,
                  padding: '13px',
                  background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)',
                  color: '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 700,
                  textShadow: '0 1px 2px rgba(0, 0, 0, 0.28)',
                  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.24)',
                  cursor: 'pointer',
                  marginTop: 2,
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
                className="login-gh-btn"
                data-testid="demo-quick-fill-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  setUsername('BHUVAN_BM');
                  setPassword('12345678');
                  setErrorMsg(null);
                }}
                style={{
                  width: '100%',
                  border: '1px solid rgba(255, 255, 255, 0.55)',
                  borderRadius: 12,
                  padding: '10px 12px',
                  background: 'rgba(255, 255, 255, 0.12)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Use demo login
              </button>

              <button
                type="button"
                className="login-gh-btn"
                onClick={() => {
                  setMode('forgot');
                  setErrorMsg(null);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#C5E898',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '4px 0',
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
                <input required className="login-gh-input" data-testid="reg-name-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ananya Kulkarni" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Username (unique, case-insensitive)</label>
                <input required className="login-gh-input" data-testid="reg-username-input" value={signupUsername} onChange={(e) => setSignupUsername(e.target.value)} placeholder="ananya_smg" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Mobile Number</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input required className="login-gh-input" data-testid="reg-mobile-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9845012345" style={fieldStyle} />
                  <button
                    type="button"
                    className="login-gh-btn"
                    onClick={() => void handleRequestSignupOtp()}
                    style={{ border: '1px solid rgba(255,255,255,0.3)', borderRadius: 12, padding: '0 14px', background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)', color: '#FFFFFF', fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap', cursor: 'pointer' }}
                  >
                    Send OTP
                  </button>
                </div>
              </div>
              {otpRequested && (
                <div>
                  <label style={labelStyle}>OTP (check server console)</label>
                  <input className="login-gh-input" data-testid="reg-otp-input" value={signupOtp} onChange={(e) => setSignupOtp(e.target.value)} placeholder="6-digit OTP" style={fieldStyle} />
                </div>
              )}
              <div>
                <label style={labelStyle}>Ward / Area</label>
                <select className="login-gh-input" value={wardId} onChange={(e) => setWardId(Number(e.target.value))} style={fieldStyle}>
                  {SHIVAMOGGA_WARDS.map((w) => (
                    <option key={w.wardId} value={w.wardId} style={{ background: '#1B4332', color: '#FFFFFF' }}>Ward {w.wardId} • {w.nameEn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Password (min 8 characters)</label>
                <input type="password" required minLength={8} className="login-gh-input" data-testid="reg-password-input" value={signupPwd} onChange={(e) => setSignupPwd(e.target.value)} placeholder="••••••••" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Confirm Password</label>
                <input type="password" required minLength={8} className="login-gh-input" data-testid="reg-confirm-input" value={signupConfirmPwd} onChange={(e) => setSignupConfirmPwd(e.target.value)} placeholder="••••••••" style={fieldStyle} />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="login-gh-btn"
                data-testid="reg-submit-btn"
                style={{ width: '100%', border: '1px solid rgba(255,255,255,0.28)', borderRadius: 12, padding: '13px', background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)', color: '#FFFFFF', fontSize: 15, fontWeight: 700, textShadow: '0 1px 2px rgba(0,0,0,0.28)', cursor: 'pointer' }}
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
                    <input required className="login-gh-input" value={forgotTarget} onChange={(e) => setForgotTarget(e.target.value)} placeholder="username or +91..." style={fieldStyle} />
                  </div>
                  <button type="submit" className="login-gh-btn" style={{ border: '1px solid rgba(255,255,255,0.28)', borderRadius: 12, padding: 13, background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                    Send Reset OTP
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleConfirmReset(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input required className="login-gh-input" value={forgotOtp} onChange={(e) => setForgotOtp(e.target.value)} placeholder="6-digit OTP from server console" style={fieldStyle} />
                  <input type="password" minLength={8} required className="login-gh-input" value={forgotNewPwd} onChange={(e) => setForgotNewPwd(e.target.value)} placeholder="New Password" style={fieldStyle} />
                  <input type="password" minLength={8} required className="login-gh-input" value={forgotConfirmPwd} onChange={(e) => setForgotConfirmPwd(e.target.value)} placeholder="Confirm Password" style={fieldStyle} />
                  <button type="submit" disabled={busy} className="login-gh-btn" style={{ border: '1px solid rgba(255,255,255,0.28)', borderRadius: 12, padding: 13, background: 'linear-gradient(135deg, #A8D672 0%, #2E7D4F 100%)', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>
                    Reset Password
                  </button>
                </form>
              )}
              <button type="button" className="login-gh-btn" onClick={() => setMode('login')} style={{ border: 'none', background: 'transparent', color: '#C5E898', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                Back to Login
              </button>
            </div>
          )}

          {/* Demo Notice */}
          <div
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 12,
              border: '1px solid rgba(255, 255, 255, 0.28)',
              background: 'rgba(15, 23, 18, 0.42)',
              color: 'rgba(255, 255, 255, 0.94)',
              fontSize: 12,
              lineHeight: 1.45,
            }}
          >
            Demo logins only. A live system needs server-side authentication.
          </div>
        </section>

        <footer
          style={{
            textAlign: 'center',
            fontSize: 11.5,
            color: 'rgba(255, 255, 255, 0.9)',
            lineHeight: 1.45,
            padding: '6px 12px',
            textShadow: '0 1px 3px rgba(0, 0, 0, 0.45)',
          }}
        >
          Independent prototype. Not an official government website and not affiliated with any government body.
        </footer>
      </main>
    </div>
  );
};
