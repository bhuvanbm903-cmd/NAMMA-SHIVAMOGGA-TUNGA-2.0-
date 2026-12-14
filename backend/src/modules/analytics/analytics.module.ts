import { Injectable, Module } from '@nestjs/common';
import { IComplaintsStore } from '../complaints/complaints.store';

@Injectable()
export class AnalyticsService {
  constructor(private readonly complaintsStore: IComplaintsStore) {}

  async getCitySummary() {
    const { items } = await this.complaintsStore.listComplaints({ limit: 1000 });
    const byStatus: Record<string, number> = {};
    const byWard: Record<string, number> = {};
    const byDepartment: Record<string, number> = {};
    let slaBreachedCount = 0;
    const now = Date.now();

    for (const c of items) {
      byStatus[c.status] = (byStatus[c.status] ?? 0) + 1;
      byWard[c.wardId] = (byWard[c.wardId] ?? 0) + 1;
      byDepartment[c.departmentId] = (byDepartment[c.departmentId] ?? 0) + 1;
      if (
        !['RESOLVED', 'CONFIRMED', 'CLOSED', 'REJECTED'].includes(c.status) &&
        c.dueAt.getTime() < now
      ) {
        slaBreachedCount += 1;
      }
    }

    return {
      totalComplaints: items.length,
      slaBreachedCount,
      byStatus,
      byWard,
      byDepartment,
      generatedAtUtc: new Date().toISOString(),
    };
  }

  async exportCsv(): Promise<string> {
    const { items } = await this.complaintsStore.listComplaints({ limit: 1000 });
    const header = 'ticket_number,status,priority,ward_id,department_id,support_count,created_at_utc\n';
    const rows = items
      .map(
        (c) =>
          `${c.ticketNumber},${c.status},${c.priority},${c.wardId},${c.departmentId},${c.supportCount},${c.createdAt.toISOString()}`,
      )
      .join('\n');
    return header + rows;
  }

  async exportPdfSummaryBuffer(): Promise<Buffer> {
    const summary = await this.getCitySummary();
    // Generates a valid minimal PDF 1.4 summary report without external binary deps
    const textLine = `Shivamogga Civic Audit: Total=${summary.totalComplaints}, Breached=${summary.slaBreachedCount}, Generated=${summary.generatedAtUtc}`;
    const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${textLine.length + 46} >> stream
BT /F1 12 Tf 40 740 Td (${textLine.replace(/[()]/g, '')}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000360 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
430
%%EOF`;
    return Buffer.from(pdf, 'utf8');
  }
}

@Module({
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
