#!/usr/bin/env node
// Makes patrickwasp.com's place on Wasupu's Dokploy, or checks it's there. Safe to run again.
//   project "websites", application "patrickwasp-site" (a Docker image the deploy workflow sets on
//   each deploy), nginx on port 8080, HTTPS with Let's Encrypt on every domain in SITE_DOMAINS.
//
//   DOKPLOY_API_KEY="$(~/Documents/github/patrickwasp/ops/scripts/ops-secret dokploy-api-token)" \
//   SITE_DOMAINS=patrickwasp.com,www.patrickwasp.com node scripts/dokploy-setup.mjs
//
// Domains are only ever added, never removed. Prints the application id, which goes in this
// repository's DOKPLOY_APPLICATION_ID variable.

const base = (process.env.DOKPLOY_URL ?? "https://cloud.wasupu.com").replace(/\/$/, "");
const key = process.env.DOKPLOY_API_KEY;
if (!key) throw new Error("Set DOKPLOY_API_KEY (ops: dokploy-api-token).");

const PROJECT = "websites";
const APP = "patrickwasp-site";
const PORT = 8080;
const DOMAINS = (process.env.SITE_DOMAINS ?? "patrickwasp.com,www.patrickwasp.com")
  .split(",").map((s) => s.trim()).filter(Boolean);

async function api(route, data) {
  const res = await fetch(`${base}/api/${route}`, {
    method: data ? "POST" : "GET",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(45_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Dokploy ${route.split("?")[0]} answered ${res.status}: ${text.slice(0, 300)}`);
  return text.trim() ? JSON.parse(text) : null;
}

let project = (await api("project.all")).find((p) => p.name === PROJECT);
if (!project) {
  await api("project.create", { name: PROJECT, description: "Public websites (wasupu.com, patrickwasp.com)" });
  project = (await api("project.all")).find((p) => p.name === PROJECT);
  console.log(`made project ${PROJECT}`);
}
const environment = project.environments.find((e) => e.isDefault) ?? project.environments[0];
if (!environment) throw new Error(`Project ${PROJECT} has no environment.`);

let app = (environment.applications ?? []).find((a) => a.name === APP);
if (!app) {
  app = await api("application.create", {
    name: APP,
    appName: APP,
    description: "patrickwasp.com: static export in nginx (patrickwasp/patrickwasp.com host/)",
    environmentId: environment.environmentId,
  });
  console.log(`made application ${APP}`);
}
const applicationId = app.applicationId;

const domains = await api(`domain.byApplicationId?applicationId=${encodeURIComponent(applicationId)}`);
for (const host of DOMAINS) {
  if (domains.some((d) => d.host === host)) continue;
  await api("domain.create", {
    host,
    path: "/",
    port: PORT,
    https: true,
    certificateType: "letsencrypt",
    applicationId,
    domainType: "application",
    stripPath: false,
  });
  console.log(`added ${host} -> ${APP}:${PORT}`);
}

console.log(`DOKPLOY_APPLICATION_ID=${applicationId}`);
