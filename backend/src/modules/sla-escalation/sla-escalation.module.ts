import { Global, Module } from '@nestjs/common';
import { WorkflowModule } from '../workflow/workflow.module';
import { EscalationWorkerService } from './escalation-worker.service';
import { SlaClockService } from './sla-clock.service';

@Global()
@Module({
  imports: [WorkflowModule],
  providers: [SlaClockService, EscalationWorkerService],
  exports: [SlaClockService, EscalationWorkerService],
})
export class SlaEscalationModule {}
