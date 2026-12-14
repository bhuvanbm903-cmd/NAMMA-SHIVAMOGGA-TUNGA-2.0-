# External Civic Integrations — Provider Interfaces & Onboarding Requirements

All external integrations are implemented strictly behind provider interfaces (`src/modules/integrations/integrations.module.ts`) with mock adapters for local/test execution. No third-party endpoints or wire formats are invented.

## 1. SMS Gateway (DLT-Registered India SMS Provider)
- **Interface**: `ISmsGatewayAdapter.sendSms({ toPhone, message, language })`
- **Required Access & Documents**:
  - TRAI DLT Entity ID & Principal Entity Registration certificate (Shivamogga City Corporation)
  - Approved DLT Sender ID (e.g., `SMGCCP`) and approved Kannada + English OTP/alert DLT Template IDs
  - Production API Key / Endpoint URL + static egress IP allowlisting

## 2. IPGRS (Karnataka Integrated Public Grievance Redressal System — 1902)
- **Interface**: `IIpgrsAdapter.syncTicket({ ticketNumber, departmentCode, summary })`
- **Required Access & Documents**:
  - Official Memorandum / MoU from **Centre for e-Governance (CeG), Govt. of Karnataka**
  - Department & District Nodal Officer credentials for Shivamogga (`District Code`)
  - Official Swagger/WSDL specification, staging sandbox credentials, and mutual TLS (mTLS) client certificate

## 3. Janahita (Urban Local Body Citizen Portal)
- **Interface**: `IJanahitaAdapter.forwardGrievance({ ticketNumber, wardNumber, categoryCode })`
- **Required Access & Documents**:
  - Authorization letter from **Directorate of Municipal Administration (DMA), Karnataka**
  - ULB mapping table linking Shivamogga Ward #1–35 codes and DMA grievance category IDs
  - Staging API token and webhook callback secret

## 4. MESCOM (Mangalore Electricity Supply Company Ltd. — Shivamogga Circle / 1912)
- **Interface**: `IMescomAdapter.createOutageTicket({ ticketNumber, latitude, longitude, isLifeSafety })`
- **Required Access & Documents**:
  - Data-sharing approval from **MESCOM IT Cell & Superintending Engineer (Shivamogga Circle)**
  - CSD Sub-Division mapping (`CSD-1 Durgigudi`, `CSD-2 Vidyanagar`, `CSD-3 Mandli-Gopala`)
  - Dedicated service account credentials for P0 life-safety escalation webhooks
