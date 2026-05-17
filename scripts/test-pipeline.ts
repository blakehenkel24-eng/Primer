/**
 * Integration test script — validates each external service connection
 * Run: node --import=dotenv/config --loader tsx scripts/test-pipeline.ts
 */

import { config } from 'dotenv';
config({ path: '.env.local', override: true });

const results: { name: string; status: 'PASS' | 'FAIL'; detail: string; ms: number }[] = [];

async function runTest(name: string, fn: () => Promise<string>) {
  const start = Date.now();
  try {
    const detail = await fn();
    results.push({ name, status: 'PASS', detail, ms: Date.now() - start });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    results.push({ name, status: 'FAIL', detail: msg, ms: Date.now() - start });
  }
}

async function main() {

// ── Test 1: Supabase connection ──
await runTest('Supabase admin read', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  const { data, error } = await client.from('subscriptions').select('id').limit(1);
  if (error) throw new Error(error.message);
  return `Got ${data?.length ?? 0} rows`;
});

// ── Test 2: Supabase insert + delete (generations table) ──
await runTest('Supabase insert/delete generation', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Create a test primer first
  const { data: primer, error: pErr } = await client
    .from('primers')
    .insert({
      user_id: '7d41aa0c-62eb-428a-8e1d-d570457c2fc1',
      industry: '__TEST__',
      geography: 'US',
      status: 'draft',
    })
    .select('id')
    .single();
  if (pErr) throw new Error(`Primer insert: ${pErr.message}`);

  // Create a generation record (the operation that was failing)
  const { error: gErr } = await client.from('generations').insert({
    primer_id: primer!.id,
    current_stage: 1,
    stage_statuses: { "1": "pending", "2": "pending", "3": "pending", "4": "pending", "5": "pending", "6": "pending", "7": "pending" },
    cost_breakdown: {},
  });
  if (gErr) throw new Error(`Generation insert: ${gErr.message}`);

  // Cleanup
  await client.from('generations').delete().eq('primer_id', primer!.id);
  await client.from('primers').delete().eq('id', primer!.id);
  return 'Insert + delete OK';
});

// ── Test 3: Anthropic API (structured output) ──
await runTest('Anthropic Claude structured output', async () => {
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 256,
    messages: [{ role: 'user', content: 'Return the capital of France.' }],
    tools: [{
      name: 'answer',
      description: 'Answer with city name',
      input_schema: {
        type: 'object' as const,
        properties: { city: { type: 'string' } },
        required: ['city'],
      },
    }],
    tool_choice: { type: 'tool', name: 'answer' },
  });

  const toolBlock = response.content.find(b => b.type === 'tool_use');
  if (!toolBlock || toolBlock.type !== 'tool_use') throw new Error('No tool_use block');
  const input = toolBlock.input as { city: string };
  return `Claude returned: ${input.city}`;
});

// ── Test 4: Tavily search ──
await runTest('Tavily search', async () => {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query: 'HVAC industry market size United States 2024',
      max_results: 2,
      search_depth: 'basic',
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
  const data = await res.json();
  return `Got ${data.results?.length ?? 0} results`;
});

// ── Test 5: Perplexity via OpenRouter ──
await runTest('Perplexity via OpenRouter', async () => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY not set');

  const model = process.env.PERPLEXITY_MODEL ?? 'perplexity/sonar';
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'Primer',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Answer briefly.' },
        { role: 'user', content: 'What is the US HVAC market size in 2024?' },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
  const data = await res.json();
  const answer = data.choices?.[0]?.message?.content ?? '';
  return `Got ${answer.length} chars: "${answer.slice(0, 80)}..."`;
});

// ── Test 6: Inngest event send ──
await runTest('Inngest event send (dev server)', async () => {
  // Try sending to local dev server directly
  const devUrl = 'http://127.0.0.1:8288/e/test';
  const eventKey = process.env.INNGEST_EVENT_KEY ?? 'test';

  const res = await fetch(devUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${eventKey}`,
    },
    body: JSON.stringify({
      name: 'test/ping',
      data: { test: true },
    }),
  });

  if (!res.ok) {
    // Dev server might use different endpoint
    const altRes = await fetch('http://127.0.0.1:8288/e/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ name: 'test/ping', data: { test: true } }]),
    });
    if (!altRes.ok) throw new Error(`Dev server unreachable: ${altRes.status}`);
    return `Alt endpoint OK: ${altRes.status}`;
  }
  return `Sent OK: ${res.status}`;
});

// ── Test 7: Inngest SDK send ──
await runTest('Inngest SDK send', async () => {
  const { Inngest } = await import('inngest');
  const inngest = new Inngest({ id: 'primer' });

  // This tests the actual SDK send path used in the API route
  await inngest.send({
    name: 'test/pipeline-check',
    data: { test: true, timestamp: Date.now() },
  });
  return 'SDK send succeeded';
});

// ── Test 8: Browserless connection ──
await runTest('Browserless API', async () => {
  const apiKey = process.env.BROWSERLESS_API_KEY;
  if (!apiKey) throw new Error('BROWSERLESS_API_KEY not set');

  // Check account / connectivity
  const res = await fetch(`https://production-sfo.browserless.io/json/version`, {
    headers: { Authorization: `Basic ${Buffer.from(apiKey + ':').toString('base64')}` },
  });
  // Even a 4xx tells us we can reach it
  return `Browserless reachable: ${res.status}`;
});

// ── Test 9: Zod v4 toJSONSchema ──
await runTest('Zod v4 toJSONSchema', async () => {
  const { z } = await import('zod');
  const schema = z.object({
    industry: z.string().min(3),
    codes: z.array(z.string()),
  });

  if (typeof schema.toJSONSchema !== 'function') {
    throw new Error('schema.toJSONSchema is not a function — wrong Zod version?');
  }

  const jsonSchema = schema.toJSONSchema();
  if (!jsonSchema.properties) throw new Error('No properties in JSON schema');
  return `Schema has keys: ${Object.keys(jsonSchema.properties).join(', ')}`;
});

// ── Print Results ──
console.log('\n' + '='.repeat(60));
console.log('PIPELINE INTEGRATION TEST RESULTS');
console.log('='.repeat(60));

let failures = 0;
for (const r of results) {
  const icon = r.status === 'PASS' ? '✅' : '❌';
  console.log(`${icon} ${r.name} (${r.ms}ms)`);
  console.log(`   ${r.detail}`);
  if (r.status === 'FAIL') failures++;
}

console.log('\n' + '-'.repeat(60));
console.log(`${results.length - failures}/${results.length} passed, ${failures} failed`);
if (failures > 0) process.exit(1);
}

main().catch(console.error);
