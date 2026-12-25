// Downloads the OpenAPI specs from running services (dev profile) into openapi/*.json.
// The specs are committed: a backend API change shows up as a diff here, and `pnpm api:generate`
// turns it into TypeScript types, so a breaking change fails the frontend type check.
//
//   AUTH_API_URL=http://localhost:8081 BROKER_API_URL=http://localhost:8082 ORDER_API_URL=http://localhost:8083 pnpm api:pull
//   pnpm api:pull order          # only the services named (auth, broker, order)
import { writeFile } from 'node:fs/promises';

const services = {
  auth: process.env.AUTH_API_URL ?? 'http://localhost:8081',
  broker: process.env.BROKER_API_URL ?? 'http://localhost:8082',
  order: process.env.ORDER_API_URL ?? 'http://localhost:8083',
};
const only = process.argv.slice(2);

/** Stable output: keys sorted, servers removed (they hold the local port). */
function normalise(value) {
  if (Array.isArray(value)) return value.map(normalise);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => key !== 'servers')
        .map((key) => [key, normalise(value[key])]),
    );
  }
  return value;
}

for (const [name, baseUrl] of Object.entries(services)) {
  if (only.length > 0 && !only.includes(name)) continue;
  const url = `${baseUrl}/v3/api-docs`;
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) {
    throw new Error(
      `${url}: HTTP ${response.status}. Is ${name}-service running with the dev profile?`,
    );
  }
  const spec = normalise(await response.json());
  await writeFile(
    new URL(`../openapi/${name}.json`, import.meta.url),
    `${JSON.stringify(spec, null, 2)}\n`,
  );
  console.log(`openapi/${name}.json <- ${url}`);
}
