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
  const { signIn, setConsent, consent, showToast, darkMode, setDarkMode } = useAppState();

  const hostedDemo = typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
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
    color: 'var(--label-secondary)',
    marginBottom: 6,
  };

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 13px',
    borderRadius: 12,
    border: '0.5px solid var(--separator)',
    background: 'var(--bg-grouped)',
    color: 'var(--label-primary)',
    fontSize: 14,
    fontFamily: 'var(--font-ios)',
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
    color: 'var(--label-secondary)',
    display: 'flex',
    alignItems: 'center',
  };

  const langIndex = language === 'kn' ? 0 : language === 'en' ? 1 : 2;
  const portalIndex = portalTab === 'citizen' ? 0 : portalTab === 'admin' ? 1 : 2;

  return (
    <div
      className="login-ios-root"
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: 'var(--bg-grouped)',
        color: 'var(--label-primary)',
        overflowY: 'auto',
        overflowX: 'hidden',
        fontFamily: 'var(--font-ios)',
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      <style>{`
        .login-ios-root {
          scroll-behavior: smooth;
        }
        .login-ios-input::placeholder {
          color: var(--label-tertiary);
        }
        .login-ios-input:focus-visible,
        .login-ios-btn:focus-visible {
          outline: 2px solid var(--tunga-blue);
          outline-offset: 2px;
        }
        .login-ios-input:focus {
          border-color: var(--tunga-blue) !important;
          box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.18);
        }
        .login-ios-btn {
          transition: transform 0.22s var(--spring-ease), opacity 0.2s ease;
        }
        .login-ios-btn:active:not(:disabled) {
          transform: scale(0.98);
          opacity: 0.9;
        }
      `}</style>

      {/* Translucent iOS Navigation Bar (matching inside app) */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          background: 'var(--bg-chrome)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          borderBottom: '0.5px solid var(--hairline)',
          zIndex: 10,
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--label-primary)' }}>
            Smart Shivamogga
          </div>
          <div style={{ fontSize: 11, color: 'var(--label-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ನಮ್ಮ ಶಿವಮೊಗ್ಗ • Civic Services Portal
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {/* True OLED Dark / White Mode Toggle */}
          <button
            type="button"
            className="login-ios-btn"
            data-testid="login-theme-toggle"
            aria-label={darkMode ? 'Switch to White Mode' : 'Switch to True OLED Dark Mode'}
            title={darkMode ? 'White Mode' : 'True OLED Dark Mode'}
            onClick={() => {
              triggerHaptic('selection');
              setDarkMode(!darkMode);
            }}
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              border: '0.5px solid var(--hairline)',
              background: 'var(--bg-pill)',
              color: 'var(--label-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {darkMode ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFD60A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>

          {/* Language Switcher (ಕ / EN / हि) */}
          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              width: 88,
              background: 'var(--bg-pill)',
              padding: 2,
              borderRadius: 999,
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 2,
                bottom: 2,
                left: 2,
                width: 'calc((100% - 4px) / 3)',
                borderRadius: 999,
                background: 'var(--bg-card)',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.14)',
                transform: `translateX(${langIndex * 100}%)`,
                transition: 'transform 0.28s var(--spring-ease)',
                pointerEvents: 'none',
              }}
            />
            {(['kn', 'en', 'hi'] as AppLanguage[]).map((lng) => (
              <button
                key={lng}
                type="button"
                className="login-ios-btn"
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
                  color: language === lng ? '#007AFF' : 'var(--label-secondary)',
                  cursor: 'pointer',
                }}
              >
                {lng === 'kn' ? 'ಕ' : lng === 'hi' ? 'हि' : 'EN'}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="login-ios-btn"
            data-testid="header-login-btn"
            onClick={() => {
              triggerHaptic('selection');
              setMode('login');
              setErrorMsg(null);
            }}
            style={{
              border: 'none',
              borderRadius: 999,
              padding: '6px 12px',
              background: '#007AFF',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Login
          </button>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 2, padding: '18px 16px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section
          style={{
            background: 'var(--bg-card)',
            border: '0.5px solid var(--hairline)',
            borderRadius: 20,
            padding: '20px 16px',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <h1 style={{ fontSize: 20, fontWeight: 700, textAlign: 'center', letterSpacing: '-0.015em', color: 'var(--label-primary)', margin: '0 0 16px' }}>
            {mode === 'signup' ? 'Citizen Sign Up' : mode === 'forgot' ? 'Reset Password' : 'Welcome – please login'}
          </h1>

          {/* 3 Portal Tabs: Native iOS Segmented Control */}
          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              padding: 3,
              borderRadius: 12,
              background: 'var(--bg-pill)',
              marginBottom: 12,
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 3,
                bottom: 3,
                left: 3,
                width: 'calc((100% - 6px) / 3)',
                borderRadius: 9.5,
                background: 'var(--bg-elevated)',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.14)',
                transform: `translateX(${portalIndex * 100}%)`,
                transition: 'transform 0.3s var(--spring-ease)',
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
                  className="login-ios-btn"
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
                    borderRadius: 9.5,
                    padding: '7px 4px',
                    fontSize: 13,
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    background: 'transparent',
                    color: active ? 'var(--label-primary)' : 'var(--label-secondary)',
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
                borderRadius: 11,
                background: 'var(--bg-pill)',
                marginBottom: 14,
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
                  borderRadius: 8.5,
                  background: 'var(--bg-elevated)',
                  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.14)',
                  transform: `translateX(${mode === 'signup' ? 100 : 0}%)`,
                  transition: 'transform 0.3s var(--spring-ease)',
                  pointerEvents: 'none',
                }}
              />
              <button
                type="button"
                className="login-ios-btn"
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
                  borderRadius: 8.5,
                  padding: '6.5px 6px',
                  fontSize: 12.5,
                  fontWeight: mode === 'login' ? 600 : 500,
                  cursor: 'pointer',
                  background: 'transparent',
                  color: mode === 'login' ? '#007AFF' : 'var(--label-secondary)',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className="login-ios-btn"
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
                  borderRadius: 8.5,
                  padding: '6.5px 6px',
                  fontSize: 12.5,
                  fontWeight: mode === 'signup' ? 600 : 500,
                  cursor: 'pointer',
                  background: 'transparent',
                  color: mode === 'signup' ? '#007AFF' : 'var(--label-secondary)',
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
                borderRadius: 12,
                background: 'rgba(255, 59, 48, 0.12)',
                border: '0.5px solid rgba(255, 59, 48, 0.4)',
                color: '#FF3B30',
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
                      className="login-ios-input"
                      style={{ ...fieldStyle, paddingLeft: 36 }}
                    >
                      {SHIVAMOGGA_DEPARTMENTS.map((d) => (
                        <option key={d.id} value={d.id} style={{ background: 'var(--bg-card)', color: 'var(--label-primary)' }}>{d.label}</option>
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
                    className="login-ios-input"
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
                    className="login-ios-input"
                    style={{ ...fieldStyle, paddingLeft: 36, paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    className="login-ios-btn"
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
                      color: 'var(--label-secondary)',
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
                className="login-ios-btn"
                data-testid="login-submit-btn"
                style={{
                  width: '100%',
                  border: 'none',
                  borderRadius: 12,
                  padding: '13px',
                  background: '#007AFF',
                  color: '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 700,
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

              {!hostedDemo && <button
                type="button"
                className="login-ios-btn"
                data-testid="demo-quick-fill-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  setUsername('BHUVAN_BM');
                  setPassword('12345678');
                  setErrorMsg(null);
                }}
                style={{
                  width: '100%',
                  border: '0.5px solid var(--hairline)',
                  borderRadius: 12,
                  padding: '10px 12px',
                  background: 'var(--bg-grouped)',
                  color: 'var(--tunga-teal)',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Use demo login
              </button>}

              {!hostedDemo && <button
                type="button"
                className="login-ios-btn"
                onClick={() => {
                  setMode('forgot');
                  setErrorMsg(null);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#007AFF',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '4px 0',
                }}
              >
                Forgot password? Reset via OTP
              </button>}
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={(e) => void handleSignup(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={labelStyle}>Full Name</label>
                <input required className="login-ios-input" data-testid="reg-name-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ananya Kulkarni" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Username (unique, case-insensitive)</label>
                <input required className="login-ios-input" data-testid="reg-username-input" value={signupUsername} onChange={(e) => setSignupUsername(e.target.value)} placeholder="ananya_smg" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>{hostedDemo ? 'Test mobile number (use 0000000000)' : 'Mobile Number'}</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input required className="login-ios-input" data-testid="reg-mobile-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9845012345" style={fieldStyle} />
                  {!hostedDemo && <button
                    type="button"
                    className="login-ios-btn"
                    onClick={() => void handleRequestSignupOtp()}
                    style={{ border: 'none', borderRadius: 12, padding: '0 14px', background: '#0D9488', color: '#FFFFFF', fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap', cursor: 'pointer' }}
                  >
                    Send OTP
                  </button>}
                </div>
              </div>
              {otpRequested && (
                <div>
                  <label style={labelStyle}>OTP (check server console)</label>
                  <input className="login-ios-input" data-testid="reg-otp-input" value={signupOtp} onChange={(e) => setSignupOtp(e.target.value)} placeholder="6-digit OTP" style={fieldStyle} />
                </div>
              )}
              <div>
                <label style={labelStyle}>Ward / Area</label>
                <select className="login-ios-input" value={wardId} onChange={(e) => setWardId(Number(e.target.value))} style={fieldStyle}>
                  {SHIVAMOGGA_WARDS.map((w) => (
                    <option key={w.wardId} value={w.wardId} style={{ background: 'var(--bg-card)', color: 'var(--label-primary)' }}>Ward {w.wardId} • {w.nameEn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Password (min 8 characters)</label>
                <input type="password" required minLength={8} className="login-ios-input" data-testid="reg-password-input" value={signupPwd} onChange={(e) => setSignupPwd(e.target.value)} placeholder="••••••••" style={fieldStyle} />
              </div>
              <div>
                <label style={labelStyle}>Confirm Password</label>
                <input type="password" required minLength={8} className="login-ios-input" data-testid="reg-confirm-input" value={signupConfirmPwd} onChange={(e) => setSignupConfirmPwd(e.target.value)} placeholder="••••••••" style={fieldStyle} />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="login-ios-btn"
                data-testid="reg-submit-btn"
                style={{ width: '100%', border: 'none', borderRadius: 12, padding: '13px', background: '#007AFF', color: '#FFFFFF', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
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
                    <input required className="login-ios-input" value={forgotTarget} onChange={(e) => setForgotTarget(e.target.value)} placeholder="username or +91..." style={fieldStyle} />
                  </div>
                  <button type="submit" className="login-ios-btn" style={{ border: 'none', borderRadius: 12, padding: 13, background: '#007AFF', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                    Send Reset OTP
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleConfirmReset(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input required className="login-ios-input" value={forgotOtp} onChange={(e) => setForgotOtp(e.target.value)} placeholder="6-digit OTP from server console" style={fieldStyle} />
                  <input type="password" minLength={8} required className="login-ios-input" value={forgotNewPwd} onChange={(e) => setForgotNewPwd(e.target.value)} placeholder="New Password" style={fieldStyle} />
                  <input type="password" minLength={8} required className="login-ios-input" value={forgotConfirmPwd} onChange={(e) => setForgotConfirmPwd(e.target.value)} placeholder="Confirm Password" style={fieldStyle} />
                  <button type="submit" disabled={busy} className="login-ios-btn" style={{ border: 'none', borderRadius: 12, padding: 13, background: '#34C759', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>
                    Reset Password
                  </button>
                </form>
              )}
              <button type="button" className="login-ios-btn" onClick={() => setMode('login')} style={{ border: 'none', background: 'transparent', color: '#007AFF', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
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
              border: '0.5px solid rgba(255, 149, 0, 0.32)',
              background: 'rgba(255, 149, 0, 0.1)',
              color: 'var(--label-secondary)',
              fontSize: 12,
              lineHeight: 1.45,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FF9500" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>{hostedDemo ? 'Hosted academic prototype. Use invented names and contact details only. Test accounts and complaints may be erased on restart. SMS verification and password reset are unavailable.' : 'Demo logins only. A live system needs server-side authentication.'}</span>
          </div>
        </section>

        <footer
          style={{
            textAlign: 'center',
            fontSize: 11.5,
            color: 'var(--label-secondary)',
            lineHeight: 1.45,
            padding: '6px 12px',
          }}
        >
          Independent prototype. Not an official government website and not affiliated with any government body.
        </footer>
      </main>
    </div>
  );
};

