import { Global, Injectable, Module } from '@nestjs/common';

export abstract class ISmsGatewayAdapter {
  abstract sendSms(params: {
    toPhone: string;
    message: string;
    language: 'kn' | 'en';
  }): Promise<{ providerMessageId: string }>;
}

export abstract class IIpgrsAdapter {
  abstract syncTicket(params: {
    ticketNumber: string;
    departmentCode: string;
    summary: string;
  }): Promise<{ externalRefId: string }>;
}

export abstract class IJanahitaAdapter {
  abstract forwardGrievance(params: {
    ticketNumber: string;
    wardNumber: number;
    categoryCode: string;
  }): Promise<{ janahitaAckId: string }>;
}

export abstract class IMescomAdapter {
  abstract createOutageTicket(params: {
    ticketNumber: string;
    latitude: number;
    longitude: number;
    isLifeSafety: boolean;
  }): Promise<{ mescomDocketId: string }>;
}

@Injectable()
export class MockSmsGatewayAdapter extends ISmsGatewayAdapter {
  public readonly dispatched: { message: string; language: 'kn' | 'en' }[] = [];

  async sendSms(params: {
    toPhone: string;
    message: string;
    language: 'kn' | 'en';
  }): Promise<{ providerMessageId: string }> {
    // Phone number intentionally omitted from memory logs
    this.dispatched.push({ message: params.message, language: params.language });
    return { providerMessageId: `MOCK-SMS-${Date.now()}` };
  }
}

@Injectable()
export class MockIpgrsAdapter extends IIpgrsAdapter {
  async syncTicket(params: {
    ticketNumber: string;
  }): Promise<{ externalRefId: string }> {
    return { externalRefId: `IPGRS-1902-MOCK-${params.ticketNumber}` };
  }
}

@Injectable()
export class MockJanahitaAdapter extends IJanahitaAdapter {
  async forwardGrievance(params: {
    ticketNumber: string;
  }): Promise<{ janahitaAckId: string }> {
    return { janahitaAckId: `JANAHITA-MOCK-${params.ticketNumber}` };
  }
}

@Injectable()
export class MockMescomAdapter extends IMescomAdapter {
  async createOutageTicket(params: {
    ticketNumber: string;
  }): Promise<{ mescomDocketId: string }> {
    return { mescomDocketId: `MESCOM-1912-MOCK-${params.ticketNumber}` };
  }
}

@Global()
@Module({
  providers: [
    { provide: ISmsGatewayAdapter, useClass: MockSmsGatewayAdapter },
    { provide: IIpgrsAdapter, useClass: MockIpgrsAdapter },
    { provide: IJanahitaAdapter, useClass: MockJanahitaAdapter },
    { provide: IMescomAdapter, useClass: MockMescomAdapter },
  ],
  exports: [
    ISmsGatewayAdapter,
    IIpgrsAdapter,
    IJanahitaAdapter,
    IMescomAdapter,
  ],
})
export class IntegrationsModule {}
