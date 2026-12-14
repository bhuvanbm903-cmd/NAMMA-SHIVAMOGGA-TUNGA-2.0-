import { Global, Module } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import {
  IAssignmentLookup,
  InMemoryAssignmentLookup,
  PrismaAssignmentLookup,
} from './assignment.service';

@Global()
@Module({
  providers: [
    {
      provide: IAssignmentLookup,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryAssignmentLookup()
          : new PrismaAssignmentLookup(prisma),
    },
  ],
  exports: [IAssignmentLookup],
})
export class AssignmentModule {}
