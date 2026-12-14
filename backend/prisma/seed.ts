import { PrismaClient, PriorityLevel, RoleCode, SlaCalendarMode } from '@prisma/client';
import * as crypto from 'node:crypto';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

function hmacPhone(phone: string): string {
  const key = process.env.PHONE_HMAC_KEY ?? 'dev-seed-hmac-key';
  return crypto.createHmac('sha256', key).update(phone).digest('hex');
}

function encryptPhone(phone: string): string {
  const rawKey = (process.env.PHONE_ENCRYPTION_KEY ?? '0'.repeat(64)).slice(0, 64);
  const key = Buffer.from(rawKey, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(phone, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export async function runSeed() {
  // 1. Roles
  const roleDefs: { code: RoleCode; nameEn: string; nameKn: string }[] = [
    { code: 'citizen', nameEn: 'Citizen', nameKn: 'ನಾಗರಿಕ' },
    { code: 'field_worker', nameEn: 'Field Worker', nameKn: 'ಕ್ಷೇತ್ರ ಸಿಬ್ಬಂದಿ' },
    { code: 'engineer', nameEn: 'Ward Engineer', nameKn: 'ವಾರ್ಡ್ ಇಂಜಿನಿಯರ್' },
    { code: 'zonal_officer', nameEn: 'Zonal Officer', nameKn: 'ವಲಯ ಅಧಿಕಾರಿ' },
    { code: 'dept_head', nameEn: 'Department Head', nameKn: 'ವಿಭಾಗ ಮುಖ್ಯಸ್ಥರು' },
    { code: 'commissioner', nameEn: 'Commissioner', nameKn: 'ಆಯುಕ್ತರು' },
    { code: 'operator', nameEn: 'ICCC Operator', nameKn: 'ಐಸಿಸಿಸಿ ಆಪರೇಟರ್' },
    { code: 'super_admin', nameEn: 'Super Admin', nameKn: 'ಸೂಪರ್ ಅಡ್ಮಿನ್' },
  ];

  for (const r of roleDefs) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: { nameEn: r.nameEn, nameKn: r.nameKn },
      create: r,
    });
  }

  // 2. Zones
  const zoneDefs = [
    { code: 'ZONE_CENTRAL', nameEn: 'Central Zone (Demo)', nameKn: 'ಕೇಂದ್ರ ವಲಯ (ಮಾದರಿ)' },
    { code: 'ZONE_NORTH', nameEn: 'North Zone (Demo)', nameKn: 'ಉತ್ತರ ವಲಯ (ಮಾದರಿ)' },
    { code: 'ZONE_SOUTH', nameEn: 'South Zone (Demo)', nameKn: 'ದಕ್ಷಿಣ ವಲಯ (ಮಾದರಿ)' },
  ];
  for (const z of zoneDefs) {
    await prisma.zone.upsert({
      where: { code: z.code },
      update: { nameEn: z.nameEn, nameKn: z.nameKn },
      create: z,
    });
  }
  const centralZone = await prisma.zone.findUniqueOrThrow({ where: { code: 'ZONE_CENTRAL' } });
  const northZone = await prisma.zone.findUniqueOrThrow({ where: { code: 'ZONE_NORTH' } });

  // 3. Fictional Sample Wards with MultiPolygon SRID 4326
  const sampleWards = [
    {
      wardNumber: 12,
      zoneId: northZone.id,
      nameEn: 'Vidyanagar (Sample Ward 12)',
      nameKn: 'ವಿದ್ಯಾನಗರ (ಮಾದರಿ ವಾರ್ಡ್ 12)',
      lat: 13.9365,
      lng: 75.581,
      wkt: 'MULTIPOLYGON(((75.576 13.932, 75.586 13.932, 75.586 13.941, 75.576 13.941, 75.576 13.932)))',
    },
    {
      wardNumber: 17,
      zoneId: centralZone.id,
      nameEn: 'Gopi Circle Central (Sample Ward 17)',
      nameKn: 'ಗೋಪಿ ವೃತ್ತ ಕೇಂದ್ರ (ಮಾದರಿ ವಾರ್ಡ್ 17)',
      lat: 13.9288,
      lng: 75.5681,
      wkt: 'MULTIPOLYGON(((75.563 13.924, 75.573 13.924, 75.573 13.932, 75.563 13.932, 75.563 13.924)))',
    },
  ];

  for (const w of sampleWards) {
    const ward = await prisma.ward.upsert({
      where: { wardNumber: w.wardNumber },
      update: { nameEn: w.nameEn, nameKn: w.nameKn, centroidLat: w.lat, centroidLng: w.lng },
      create: {
        wardNumber: w.wardNumber,
        zoneId: w.zoneId,
        nameEn: w.nameEn,
        nameKn: w.nameKn,
        centroidLat: w.lat,
        centroidLng: w.lng,
      },
    });
    await prisma.$executeRaw`
      UPDATE wards
      SET boundary = ST_GeomFromText(${w.wkt}, 4326)
      WHERE id = ${ward.id}::uuid
    `;
  }

  // 4. Departments & Categories + SLA Policies
  const deptDefs = [
    { code: 'SMC_ENG', nameEn: 'SMC Civil Engineering', nameKn: 'ಪಾಲಿಕೆ ಸಿವಿಲ್ ಇಂಜಿನಿಯರಿಂಗ್', helpline: '08182-222525' },
    { code: 'SMC_SWM', nameEn: 'SMC Health & Solid Waste', nameKn: 'ಪಾಲಿಕೆ ಆರೋಗ್ಯ ಮತ್ತು ಘನತ್ಯಾಜ್ಯ', helpline: '08182-222526' },
    { code: 'MESCOM', nameEn: 'MESCOM Shivamogga Circle', nameKn: 'ಮೆಸ್ಕಾಂ ಶಿವಮೊಗ್ಗ ವೃತ್ತ', helpline: '1912' },
    { code: 'KUWSDB', nameEn: 'KUWS&DB Water & UGD', nameKn: 'ನೀರು ಸರಬರಾಜು ಮತ್ತು ಒಳಚರಂಡಿ ಮಂಡಳಿ', helpline: '08182-255411' },
  ];
  for (const d of deptDefs) {
    await prisma.department.upsert({
      where: { code: d.code },
      update: { nameEn: d.nameEn, nameKn: d.nameKn },
      create: d,
    });
  }

  const smcEng = await prisma.department.findUniqueOrThrow({ where: { code: 'SMC_ENG' } });
  const mescom = await prisma.department.findUniqueOrThrow({ where: { code: 'MESCOM' } });

  const catDefs: { code: string; deptId: string; nameEn: string; nameKn: string; priority: PriorityLevel; resolveMins: number; mode: SlaCalendarMode }[] = [
    {
      code: 'POTHOLE',
      deptId: smcEng.id,
      nameEn: 'Pothole & Road Crater',
      nameKn: 'ರಸ್ತೆ ಗುಂಡಿ',
      priority: 'P2',
      resolveMins: 72 * 60,
      mode: 'WORKING_HOURS',
    },
    {
      code: 'LIVE_WIRE',
      deptId: mescom.id,
      nameEn: 'Snapped / Live Electric Wire',
      nameKn: 'ತುಂಡಾದ ಜೀವಂತ ವಿದ್ಯುತ್ ತಂತಿ',
      priority: 'P0',
      resolveMins: 120,
      mode: 'CALENDAR_HOURS',
    },
  ];

  for (const c of catDefs) {
    const cat = await prisma.category.upsert({
      where: { code: c.code },
      update: { nameEn: c.nameEn, nameKn: c.nameKn, defaultPriority: c.priority },
      create: {
        departmentId: c.deptId,
        code: c.code,
        nameEn: c.nameEn,
        nameKn: c.nameKn,
        defaultPriority: c.priority,
      },
    });
    await prisma.slaPolicy.upsert({
      where: { categoryId_priority: { categoryId: cat.id, priority: c.priority } },
      update: { resolveMinutes: c.resolveMins, calendarMode: c.mode },
      create: {
        categoryId: cat.id,
        priority: c.priority,
        calendarMode: c.mode,
        acknowledgeMinutes: c.priority === 'P0' ? 15 : 240,
        resolveMinutes: c.resolveMins,
        maxHoldDays: 14,
      },
    });
  }

  // 5. Fictional Sample Users (Citizen, Ward Engineer, Super Admin)
  const adminPasswordHash = await argon2.hash('DemoAdmin!2026');
  const adminPhone = '+919000000001';
  await prisma.user.upsert({
    where: { phoneHmac: hmacPhone(adminPhone) },
    update: {},
    create: {
      phoneEncrypted: encryptPhone(adminPhone),
      phoneHmac: hmacPhone(adminPhone),
      email: 'admin.demo@shivamogga-civic.example',
      name: 'Fictional Admin User',
      preferredLang: 'en',
      passwordHash: adminPasswordHash,
      dpdpConsentVersion: '2023.1',
      dpdpConsentedAt: new Date(),
    },
  });
}

if (require.main === module) {
  runSeed()
    .then(() => prisma.$disconnect())
    .catch(async (err) => {
      console.error(err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
