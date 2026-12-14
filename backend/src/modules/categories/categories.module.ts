import { Injectable, Module } from '@nestjs/common';
import { PriorityLevel } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';

export interface DepartmentRecord {
  id: string;
  code: string;
  nameEn: string;
  nameKn: string;
  helpline: string | null;
  deletedAt: Date | null;
}

export interface CategoryRecord {
  id: string;
  departmentId: string;
  code: string;
  nameEn: string;
  nameKn: string;
  defaultPriority: PriorityLevel;
  deletedAt: Date | null;
}

export abstract class ICatalogStore {
  abstract listDepartments(): Promise<DepartmentRecord[]>;
  abstract listCategories(): Promise<CategoryRecord[]>;
  abstract findCategoryById(id: string): Promise<CategoryRecord | null>;
  abstract upsertDepartment(input: Omit<DepartmentRecord, 'deletedAt'>): Promise<DepartmentRecord>;
  abstract upsertCategory(input: Omit<CategoryRecord, 'deletedAt'>): Promise<CategoryRecord>;
}

@Injectable()
export class PrismaCatalogStore extends ICatalogStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  listDepartments(): Promise<DepartmentRecord[]> {
    return this.prisma.department.findMany({ where: { deletedAt: null } });
  }

  listCategories(): Promise<CategoryRecord[]> {
    return this.prisma.category.findMany({ where: { deletedAt: null } });
  }

  findCategoryById(id: string): Promise<CategoryRecord | null> {
    return this.prisma.category.findFirst({ where: { id, deletedAt: null } });
  }

  upsertDepartment(input: Omit<DepartmentRecord, 'deletedAt'>): Promise<DepartmentRecord> {
    return this.prisma.department.upsert({
      where: { code: input.code },
      update: { nameEn: input.nameEn, nameKn: input.nameKn, helpline: input.helpline, deletedAt: null },
      create: input,
    });
  }

  upsertCategory(input: Omit<CategoryRecord, 'deletedAt'>): Promise<CategoryRecord> {
    return this.prisma.category.upsert({
      where: { code: input.code },
      update: {
        departmentId: input.departmentId,
        nameEn: input.nameEn,
        nameKn: input.nameKn,
        defaultPriority: input.defaultPriority,
        deletedAt: null,
      },
      create: input,
    });
  }
}

@Injectable()
export class InMemoryCatalogStore extends ICatalogStore {
  private readonly departments: DepartmentRecord[] = [
    {
      id: 'dept-smc-eng',
      code: 'SMC_ENG',
      nameEn: 'SMC Civil Engineering',
      nameKn: 'ಪಾಲಿಕೆ ಸಿವಿಲ್ ಇಂಜಿನಿಯರಿಂಗ್',
      helpline: '08182-222525',
      deletedAt: null,
    },
    {
      id: 'dept-mescom',
      code: 'MESCOM',
      nameEn: 'MESCOM Shivamogga Circle',
      nameKn: 'ಮೆಸ್ಕಾಂ ಶಿವಮೊಗ್ಗ ವೃತ್ತ',
      helpline: '1912',
      deletedAt: null,
    },
  ];

  private readonly categories: CategoryRecord[] = [
    {
      id: 'cat-pothole',
      departmentId: 'dept-smc-eng',
      code: 'POTHOLE',
      nameEn: 'Pothole & Road Crater',
      nameKn: 'ರಸ್ತೆ ಗುಂಡಿ',
      defaultPriority: 'P2',
      deletedAt: null,
    },
    {
      id: 'cat-live-wire',
      departmentId: 'dept-mescom',
      code: 'LIVE_WIRE',
      nameEn: 'Snapped / Live Electric Wire',
      nameKn: 'ತುಂಡಾದ ಜೀವಂತ ವಿದ್ಯುತ್ ತಂತಿ',
      defaultPriority: 'P0',
      deletedAt: null,
    },
  ];

  async listDepartments(): Promise<DepartmentRecord[]> {
    return this.departments.filter((d) => !d.deletedAt);
  }

  async listCategories(): Promise<CategoryRecord[]> {
    return this.categories.filter((c) => !c.deletedAt);
  }

  async findCategoryById(id: string): Promise<CategoryRecord | null> {
    return this.categories.find((c) => c.id === id && !c.deletedAt) ?? null;
  }

  async upsertDepartment(input: Omit<DepartmentRecord, 'deletedAt'>): Promise<DepartmentRecord> {
    const existing = this.departments.find((d) => d.code === input.code);
    if (existing) {
      Object.assign(existing, input, { deletedAt: null });
      return existing;
    }
    const created: DepartmentRecord = { ...input, deletedAt: null };
    this.departments.push(created);
    return created;
  }

  async upsertCategory(input: Omit<CategoryRecord, 'deletedAt'>): Promise<CategoryRecord> {
    const existing = this.categories.find((c) => c.code === input.code);
    if (existing) {
      Object.assign(existing, input, { deletedAt: null });
      return existing;
    }
    const created: CategoryRecord = { ...input, deletedAt: null };
    this.categories.push(created);
    return created;
  }
}

@Module({
  providers: [
    {
      provide: ICatalogStore,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryCatalogStore()
          : new PrismaCatalogStore(prisma),
    },
  ],
  exports: [ICatalogStore],
})
export class CategoriesModule {}
