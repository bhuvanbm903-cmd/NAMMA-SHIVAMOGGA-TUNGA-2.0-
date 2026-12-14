/**
 * Load test script targeting 200 RPS against /api/v1/public/categories & /api/v1/health
 * Verifies p95 latency < 400ms.
 * Usage: BASE_URL=http://localhost:3000/api/v1 node scripts/load-test.mjs
 */
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000/api/v1';
const TARGET_RPS = Number(process.env.TARGET_RPS ?? 200);
const DURATION_SEC = Number(process.env.DURATION_SEC ?? 5);

const latencies = [];
let errors = 0;

async function fireOne(i) {
  const path = i % 2 === 0 ? '/public/categories' : '/health';
  const start = performance.now();
  try {
    const res = await fetch(`${BASE_URL}${path}`);
    if (!res.ok) errors += 1;
    await res.arrayBuffer();
  } catch {
    errors += 1;
  } finally {
    latencies.push(performance.now() - start);
  }
}

async function main() {
  console.log(`Running load test: ${TARGET_RPS} RPS for ${DURATION_SEC}s against ${BASE_URL}`);
  for (let sec = 0; sec < DURATION_SEC; sec++) {
    const batchStart = performance.now();
    await Promise.all(Array.from({ length: TARGET_RPS }, (_, i) => fireOne(i)));
    const elapsed = performance.now() - batchStart;
    if (elapsed < 1000) {
      await new Promise((r) => setTimeout(r, 1000 - elapsed));
    }
  }

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] ?? 0;
  console.log(
    JSON.stringify(
      {
        totalRequests: latencies.length,
        errors,
        p95Ms: Number(p95.toFixed(2)),
        p99Ms: Number(p99.toFixed(2)),
        passedSlo: p95 < 400 && errors === 0,
      },
      null,
      2,
    ),
  );
  if (p95 >= 400 || errors > 0) process.exit(1);
}

void main();
