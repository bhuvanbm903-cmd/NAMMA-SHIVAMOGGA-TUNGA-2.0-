import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { authClient } from '@/data/security/AuthClientService';

async function seedTestAccountInStorage(params: {
  uid: string;
  fullName: string;
  username: string;
  mobileNumber: string;
  passwordPlain: string;
  role: 'ward_engineer' | 'super_admin';
  assignedWardId: number;
}) {
  const normUser = params.username.trim().toLowerCase();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${normUser}:${params.passwordPlain}`));
  const passwordHash = Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const raw = localStorage.getItem('tunga2_auth_store_v1');
  const db = raw ? (JSON.parse(raw) as { users: unknown[]; sessions: unknown[]; otps: Record<string, unknown> }) : { users: [], sessions: [], otps: {} };
  db.users.push({
    uid: params.uid,
    fullName: params.fullName,
    username: normUser,
    mobileNumber: params.mobileNumber,
    passwordHash,
    role: params.role,
    assignedWardId: params.assignedWardId,
    failedAttempts: 0,
    nextAllowedLoginAt: null,
    isBlocked: false,
  });
  localStorage.setItem('tunga2_auth_store_v1', JSON.stringify(db));
}

function renderApp() {
  return render(<App />);
}

async function signUpCitizenViaUi(username = 'kavya_bhat', mobile = '9845012345') {
  fireEvent.click(screen.getByTestId('auth-mode-signup'));
  fireEvent.change(screen.getByTestId('reg-name-input'), {
    target: { value: 'Kavya Bhat' },
  });
  fireEvent.change(screen.getByTestId('reg-username-input'), {
    target: { value: username },
  });
  fireEvent.change(screen.getByTestId('reg-mobile-input'), {
    target: { value: mobile },
  });
  fireEvent.change(screen.getByTestId('reg-password-input'), {
    target: { value: 'TungaPass!2026' },
  });
  fireEvent.change(screen.getByTestId('reg-confirm-input'), {
    target: { value: 'TungaPass!2026' },
  });

  // Request mock OTP (dispatched in local fallback when server isn't running)
  fireEvent.click(screen.getByText('Send OTP'));
  await waitFor(() => expect(authClient.lastDispatchedOtpForTest.get(`+91${mobile}`)).toBeTruthy());
  const otp = authClient.lastDispatchedOtpForTest.get(`+91${mobile}`)!;
  fireEvent.change(screen.getByTestId('reg-otp-input'), {
    target: { value: otp },
  });
  fireEvent.click(screen.getByTestId('reg-submit-btn'));
}

describe('Namma Shivamogga Server-Enforced Auth & End-to-End Flows', () => {
  it('supports Citizen Sign Up with OTP + Username/Password and switches languages dynamically', async () => {
    renderApp();

    expect(screen.getByText('Smart Shivamogga')).toBeInTheDocument();
    await signUpCitizenViaUi('citizen_ui_1', '9845011122');

    await waitFor(() => expect(screen.getByTestId('ward-pill-btn')).toBeInTheDocument());
    expect(screen.getByTestId('ward-pill-btn')).toHaveTextContent('12');

    // Switch languages dynamically from Home quick switcher
    fireEvent.click(screen.getByTestId('quick-lang-kn'));
    expect(screen.getByRole('heading', { name: 'ನಮ್ಮ ಶಿವಮೊಗ್ಗ' })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('quick-lang-en'));
    expect(screen.getByRole('heading', { name: 'Namma Shivamogga' })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('quick-lang-hi'));
    expect(screen.getByRole('heading', { name: 'नम्मा शिवमोग्गा' })).toBeInTheDocument();

    // Switch App Mode & hardcoded demo login disclaimers remain removed
    fireEvent.click(screen.getByTestId('tab-profile'));
    expect(screen.queryByText(/Switch App Mode/i)).not.toBeInTheDocument();
  });

  it('removes P0 LIVE banner, auto-blur, (Sim), and (+), enforces Step 1 media lock, preserves draft, and updates Track badge', async () => {
    renderApp();
    await signUpCitizenViaUi('citizen_ui_2', '9845022233');

    await waitFor(() => expect(screen.getByTestId('tab-report')).toBeInTheDocument());
    fireEvent.click(screen.getByText('EN'));

    expect(screen.queryByText(/P0 LIVE/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('tab-report')).toHaveTextContent('Report');
    expect(screen.getByTestId('tab-report')).not.toHaveTextContent('(+)');

    const initialOpenCount = Number(screen.getByTestId('track-tab-badge').textContent);
    expect(initialOpenCount).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId('tab-report'));

    expect(screen.queryByText(/Auto-blur/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\(Sim\)/i)).not.toBeInTheDocument();

    const step1Next = screen.getByTestId('report-step1-next') as HTMLButtonElement;
    expect(step1Next.disabled).toBe(true);
    expect(screen.getByTestId('photo-count-badge')).toHaveTextContent('0/4');

    const galleryInput = screen.getByTestId('gallery-file-input') as HTMLInputElement;
    const file1 = new File(['img1'], 'pothole1.jpg', { type: 'image/jpeg' });
    const file2 = new File(['img2'], 'pothole2.jpg', { type: 'image/jpeg' });
    fireEvent.change(galleryInput, { target: { files: [file1, file2] } });

    await waitFor(() => expect(screen.getByTestId('photo-count-badge')).toHaveTextContent('2/4'));
    expect(step1Next.disabled).toBe(false);

    const removeButtons = screen.getAllByRole('button', { name: 'Remove photo' });
    fireEvent.click(removeButtons[0]);
    expect(screen.getByTestId('photo-count-badge')).toHaveTextContent('1/4');

    fireEvent.click(screen.getByTestId('report-step1-next'));

    fireEvent.change(screen.getByTestId('report-title-input'), {
      target: { value: 'Streetlight outage near Vidyanagar 4th Cross' },
    });
    fireEvent.change(screen.getByTestId('report-desc-input'), {
      target: { value: 'Smart LED streetlight pole dark near stadium road' },
    });
    fireEvent.click(screen.getByTestId('report-step2-prev'));
    expect(screen.getByTestId('photo-count-badge')).toHaveTextContent('1/4');
    fireEvent.click(screen.getByTestId('report-step1-next'));
    expect((screen.getByTestId('report-title-input') as HTMLInputElement).value).toBe(
      'Streetlight outage near Vidyanagar 4th Cross',
    );

    fireEvent.click(screen.getByTestId('report-step2-next'));
    await waitFor(() => expect(screen.getByTestId('report-step3-next')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('report-step3-next'));

    fireEvent.click(screen.getByTestId('submit-ticket-btn'));
    await waitFor(() => expect(screen.getByTestId('ticket-issued-card')).toBeInTheDocument());
    expect(screen.getByTestId('ticket-issued-card')).toHaveTextContent(/SMG-2026-W12-/);

    expect(Number(screen.getByTestId('track-tab-badge').textContent)).toBe(initialOpenCount + 1);

    fireEvent.click(screen.getByTestId('view-issued-in-track-btn'));
    expect(screen.getByTestId('swipe-back-view')).toBeInTheDocument();
  });

  it('supports Citizen 72-hr Reopen & Escalate and Swipe-Back navigation', async () => {
    renderApp();
    await signUpCitizenViaUi('citizen_ui_3', '9845033344');

    await waitFor(() => expect(screen.getByTestId('tab-track')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('tab-track'));

    const ticketCard = await screen.findByTestId('track-ticket-SMG-2026-W17-00478');
    fireEvent.click(ticketCard);

    expect(screen.getByTestId('swipe-back-view')).toBeInTheDocument();
    expect(screen.getByTestId('citizen-verification-card')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('reopen-reason-input'), {
      target: { value: 'Edge of pothole is still sunken' },
    });
    fireEvent.click(screen.getByTestId('reopen-escalate-btn'));

    await waitFor(() => {
      expect(screen.getByText(/Tier 2/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('swipe-back-button'));
    expect(screen.queryByTestId('swipe-back-view')).not.toBeInTheDocument();
  });

  it('routes Staff roles directly to Queue, Map, Profile tabs and enforces 50m GPS proof-of-work lock', async () => {
    await seedTestAccountInStorage({
      uid: 'staff-ward-12',
      fullName: 'Er. Ramesh Ward 12',
      username: 'ward12_test_je',
      mobileNumber: '+919845044455',
      passwordPlain: 'WardStaff!2026',
      role: 'ward_engineer',
      assignedWardId: 12,
    });

    renderApp();
    fireEvent.click(screen.getByText('EN'));
    fireEvent.click(screen.getByTestId('role-tab-department'));
    expect(screen.getByTestId('dept-select')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('login-username-input'), {
      target: { value: 'ward12_test_je' },
    });
    fireEvent.change(screen.getByTestId('login-password-input'), {
      target: { value: 'WardStaff!2026' },
    });
    fireEvent.click(screen.getByTestId('login-submit-btn'));

    // Staff tabs: Queue, Map, Profile (no Citizen Report/Civic Hub tabs)
    await waitFor(() => expect(screen.getByTestId('tab-queue')).toBeInTheDocument());
    expect(screen.getByTestId('tab-map')).toBeInTheDocument();
    expect(screen.getByTestId('tab-profile')).toBeInTheDocument();
    expect(screen.queryByTestId('tab-report')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tab-profile'));

    const openProofBtn = await screen.findByTestId('open-proof-sheet-SMG-2026-W10-00472');
    fireEvent.click(openProofBtn);

    const proofInput = screen.getByTestId('proof-camera-input') as HTMLInputElement;
    const afterFile = new File(['after'], 'repaired.jpg', { type: 'image/jpeg' });
    fireEvent.change(proofInput, { target: { files: [afterFile] } });
    await screen.findByAltText('Live After Repair');

    fireEvent.change(screen.getByTestId('proof-crew-input'), {
      target: { value: 'SMC Crew 4' },
    });
    fireEvent.change(screen.getByTestId('proof-remarks-input'), {
      target: { value: 'Bitumen patch completed and rolled' },
    });

    // Mock device GPS >50m away from Savalanga Road ticket pin (13.9410, 75.5655)
    let coords = { latitude: 13.9422, longitude: 75.5655 };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback) => ok({ coords } as GeolocationPosition),
      },
    });

    fireEvent.click(screen.getByTestId('fetch-proof-gps-btn'));
    fireEvent.click(screen.getByTestId('submit-proof-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('proof-validation-error')).toHaveTextContent(/GPS mismatch/);
    });

    // Now move within 50m (~8m) and submit successfully
    coords = { latitude: 13.94106, longitude: 75.56554 };
    fireEvent.click(screen.getByTestId('fetch-proof-gps-btn'));
    fireEvent.click(screen.getByTestId('submit-proof-btn'));

    await waitFor(() => {
      expect(screen.queryByTestId('submit-proof-btn')).not.toBeInTheDocument();
    });
  });

  it('routes super_admin users directly to the Admin Console tab and protects Citizen tabs', async () => {
    await seedTestAccountInStorage({
      uid: 'admin-ui-1',
      fullName: 'Shivamogga Root Admin',
      username: 'ui_root_admin',
      mobileNumber: '+919845055566',
      passwordPlain: 'RootAdmin!2026',
      role: 'super_admin',
      assignedWardId: 0,
    });

    renderApp();
    fireEvent.click(screen.getByTestId('role-tab-admin'));
    fireEvent.click(screen.getByTestId('demo-quick-fill-btn'));
    expect((screen.getByTestId('login-username-input') as HTMLInputElement).value).toBe('BHUVAN_BM');
    expect((screen.getByTestId('login-password-input') as HTMLInputElement).value).toBe('12345678');

    fireEvent.change(screen.getByTestId('login-username-input'), {
      target: { value: 'ui_root_admin' },
    });
    fireEvent.change(screen.getByTestId('login-password-input'), {
      target: { value: 'RootAdmin!2026' },
    });
    fireEvent.click(screen.getByTestId('login-submit-btn'));

    await waitFor(() => expect(screen.getByTestId('tab-admin')).toBeInTheDocument());
    expect(screen.getByTestId('tab-queue')).toBeInTheDocument();
    expect(screen.getByTestId('tab-map')).toBeInTheDocument();
    expect(screen.getByTestId('tab-profile')).toBeInTheDocument();
    expect(screen.queryByTestId('tab-home')).not.toBeInTheDocument();
  });
});
