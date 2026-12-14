import { describe, expect, it } from 'vitest';
import { AuthClientService, BilingualAuthError } from '@/data/security/AuthClientService';

describe('Namma Shivamogga Persistent Auth, Sign Up, 30-Day Stay Logged In & Offline Survival', () => {
  it('completes Sign Up with 1-time mobile OTP, enforces unique case-insensitive username, and never stores password', async () => {
    const auth = new AuthClientService();
    const { otpHint } = await auth.requestSignupOtp('Ananya_SMG', '9845012345');

    // Password mismatch returns bilingual Kannada + English error
    await expect(
      auth.signupWithOtp({
        fullName: 'Ananya Kulkarni',
        username: 'Ananya_SMG',
        mobileNumber: '9845012345',
        otp: otpHint,
        password: 'StrongPassword123',
        confirmPassword: 'DifferentPassword',
      }),
    ).rejects.toMatchObject({
      messageEn: expect.stringContaining('do not match'),
      messageKn: expect.stringContaining('ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ'),
    });

    const session = await auth.signupWithOtp({
      fullName: 'Ananya Kulkarni',
      username: 'Ananya_SMG',
      mobileNumber: '9845012345',
      otp: otpHint,
      password: 'StrongPassword123',
      confirmPassword: 'StrongPassword123',
    });
    expect(session.name).toBe('Ananya Kulkarni');

    // Case-insensitive uniqueness check
    await expect(
      auth.requestSignupOtp('ananya_smg', '9845099999'),
    ).rejects.toBeInstanceOf(BilingualAuthError);

    // Tokens stored in vault; password MUST NOT be stored in vault or session storage
    const storedTokens = await auth.vault.loadTokens();
    expect(storedTokens?.accessToken).toBeTruthy();
    expect(storedTokens?.refreshToken).toBeTruthy();
    expect(JSON.stringify(storedTokens)).not.toContain('StrongPassword123');
    expect(localStorage.getItem('tunga2_session') ?? '').not.toContain('StrongPassword123');
  });

  it('applies increasing delays after 5 wrong login attempts and resets password via OTP', async () => {
    const auth = new AuthClientService();
    const { otpHint } = await auth.requestSignupOtp('ravi_smg', '9845022222');
    await auth.signupWithOtp({
      fullName: 'Ravi Kumar',
      username: 'ravi_smg',
      mobileNumber: '9845022222',
      otp: otpHint,
      password: 'MySecretPassword9',
      confirmPassword: 'MySecretPassword9',
    });

    const t0 = 1_780_000_000_000;
    // 5 wrong attempts -> 5th triggers 30s delay
    for (let i = 0; i < 5; i++) {
      await expect(
        auth.loginWithUsernamePassword({
          username: 'ravi_smg',
          password: 'WrongPassword',
          nowMs: t0 + i * 1000,
        }),
      ).rejects.toThrow(/Invalid username or password/);
    }

    // Immediate attempt within 30s delay is rejected with retry wait
    await expect(
      auth.loginWithUsernamePassword({
        username: 'ravi_smg',
        password: 'MySecretPassword9',
        nowMs: t0 + 10_000,
      }),
    ).rejects.toMatchObject({ retryAfterSeconds: expect.any(Number) });

    // 6th wrong attempt after 30s doubles delay to 60s
    await expect(
      auth.loginWithUsernamePassword({
        username: 'ravi_smg',
        password: 'WrongPassword',
        nowMs: t0 + 35_000,
      }),
    ).rejects.toThrow();

    await expect(
      auth.loginWithUsernamePassword({
        username: 'ravi_smg',
        password: 'MySecretPassword9',
        nowMs: t0 + 75_000, // 40s after 6th fail -> still inside 60s delay
      }),
    ).rejects.toMatchObject({ retryAfterSeconds: expect.any(Number) });

    // Forgot password via OTP succeeds and clears delay
    const resetOtp = await auth.requestForgotPasswordOtp('ravi_smg');
    await auth.resetPasswordViaOtp({
      usernameOrMobile: 'ravi_smg',
      otp: resetOtp.otpHint!,
      newPassword: 'NewStrongPassword8',
      confirmPassword: 'NewStrongPassword8',
    });

    const loggedIn = await auth.loginWithUsernamePassword({
      username: 'ravi_smg',
      password: 'NewStrongPassword8',
      nowMs: t0 + 80_000,
    });
    expect(loggedIn.uid).toBeTruthy();
  });

  it('stays logged in across app restart, app update, 30 days unused, and offline/server-down', async () => {
    const auth1 = new AuthClientService();
    const { otpHint } = await auth1.requestSignupOtp('persistent_user', '9845033333');
    const session = await auth1.signupWithOtp({
      fullName: 'Persistent Citizen',
      username: 'persistent_user',
      mobileNumber: '9845033333',
      otp: otpHint,
      password: 'LongTermPassword1',
      confirmPassword: 'LongTermPassword1',
    });

    const initialTokens = await auth1.vault.loadTokens();
    expect(initialTokens).not.toBeNull();

    // Simulate app restart & app update (new AuthClientService instance)
    const authAfterRestart = new AuthClientService();

    // Simulate offline / server down -> MUST keep user logged in and NOT clear tokens
    authAfterRestart.simulateServerDown = true;
    const offlineCheck = await authAfterRestart.silentRefreshIfNeeded(true, Date.now() + 2 * 3600_000);
    expect(offlineCheck.keptLoggedIn).toBe(true);
    expect(offlineCheck.revoked).toBe(false);
    expect(await authAfterRestart.vault.loadTokens()).not.toBeNull();

    // Simulate coming back online after 30 DAYS UNUSED -> silently rotates refresh token!
    authAfterRestart.simulateServerDown = false;
    const thirtyDaysLater = Date.now() + 30 * 86400 * 1000;
    const after30Days = await authAfterRestart.silentRefreshIfNeeded(false, thirtyDaysLater);
    expect(after30Days.keptLoggedIn).toBe(true);
    expect(after30Days.revoked).toBe(false);

    const rotatedTokens = await authAfterRestart.vault.loadTokens();
    expect(rotatedTokens?.refreshToken).not.toBe(initialTokens?.refreshToken);

    // Log out this device ends session cleanly
    const devices = await authAfterRestart.listLoggedInDevices(session.uid);
    expect(devices).toHaveLength(1);
    const out = await authAfterRestart.logoutDevice(session.uid, devices[0].sessionId);
    expect(out.loggedOutCurrent).toBe(true);
    expect(await authAfterRestart.vault.loadTokens()).toBeNull();
  });
});
