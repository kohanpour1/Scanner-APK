import http from "node:http";
import fs from "node:fs";
import os from "node:os";

const file = process.env.SYNC_FILE || new URL("./sync-data.json", import.meta.url).pathname;
const port = Number(process.env.PORT || 8080);
const token = process.env.SYNC_TOKEN || "";

const empty = () => ({ buyers: [], lines: [], scans: [], leaves: [] });

export function lineKey(row) {
  return [row.period || "", row.phase || "", row.pattern || "", row.bran || ""].join("\u001f");
}
function buyerKey(row) {
  return String(row.code || row.buyerCode || "");
}
function scanKey(row) {
  return `${row.type}|${row.qr}`;
}

export function merge(db, incoming) {
  const role = incoming?.viewer?.role || "ADMIN";
  const viewerCode = String(incoming?.viewer?.buyerCode || "");
  const next = {
    buyers: db.buyers.map((b) => ({ ...b })),
    lines: db.lines.map((l) => ({ ...l })),
    scans: db.scans.map((s) => ({ ...s })),
    leaves: db.leaves.map((l) => ({ ...l })),
  };
  if (role === "ADMIN") {
    const buyers = new Map(next.buyers.map((b) => [buyerKey(b), b]));
    for (const b of incoming.buyers || []) {
      const code = buyerKey(b);
      if (!code) continue;
      buyers.set(code, {
        code,
        nationalId: String(b.nationalId || ""),
        name: String(b.name || code),
        province: String(b.province || ""),
        county: String(b.county || ""),
        address: String(b.address || ""),
        workingDays: Math.min(31, Math.max(1, Number(b.workingDays) || 13)),
      });
    }
    next.buyers = [...buyers.values()];
    const lines = new Map(next.lines.map((l) => [`${l.buyerCode}\u001f${lineKey(l)}`, l]));
    for (const l of incoming.lines || []) {
      const code = String(l.buyerCode || "");
      if (!code) continue;
      const row = {
        buyerCode: code,
        province: String(l.province || ""),
        county: String(l.county || ""),
        period: String(l.period || ""),
        phase: String(l.phase || ""),
        pattern: String(l.pattern || ""),
        bran: String(l.bran || ""),
        consumption: String(l.consumption || ""),
        flourSales: Number(l.flourSales) || 0,
        quotaKg: Number(l.quotaKg) || 0,
        usedQuotaKg: Number(l.usedQuotaKg) || 0,
        diffKg: Number(l.diffKg) || 0,
        editKg: Number(l.editKg) || 0,
        compensatoryKg: Number(l.compensatoryKg) || 0,
        workingDays: Math.min(31, Math.max(1, Number(l.workingDays) || 13)),
        notes: String(l.notes || ""),
        createdBy: String(l.createdBy || ""),
        createdAt: String(l.createdAt || ""),
        editedBy: String(l.editedBy || ""),
        editedAt: String(l.editedAt || ""),
      };
      lines.set(`${code}\u001f${lineKey(row)}`, row);
    }
    next.lines = [...lines.values()];
    const leaves = new Map(next.leaves.map((l) => [`${l.buyerCode}|${l.day}`, l]));
    for (const l of incoming.leaves || []) {
      if (!l.buyerCode || !l.day) continue;
      leaves.set(`${l.buyerCode}|${l.day}`, { buyerCode: String(l.buyerCode), day: String(l.day) });
    }
    next.leaves = [...leaves.values()];
  }
  const scans = new Map(next.scans.map((s) => [scanKey(s), s]));
  for (const s of incoming.scans || []) {
    if (!s || !s.qr || !s.type || !s.buyerCode) continue;
    if (role === "BUYER" && viewerCode && String(s.buyerCode) !== viewerCode) continue;
    const key = scanKey(s);
    if (scans.has(key)) continue;
    scans.set(key, {
      qr: String(s.qr),
      type: String(s.type),
      at: String(s.at || ""),
      buyerCode: String(s.buyerCode),
      period: String(s.period || ""),
      phase: String(s.phase || ""),
      pattern: String(s.pattern || ""),
      bran: String(s.bran || ""),
    });
  }
  next.scans = [...scans.values()];
  return next;
}

export function filterFor(db, viewer) {
  const role = viewer?.role || "ADMIN";
  if (role !== "BUYER") return db;
  const code = String(viewer?.buyerCode || "");
  return {
    buyers: db.buyers.filter((b) => b.code === code),
    lines: db.lines.filter((l) => l.buyerCode === code),
    scans: db.scans.filter((s) => s.buyerCode === code),
    leaves: db.leaves.filter((l) => l.buyerCode === code),
  };
}

export function report(db) {
  const groups = new Map();
  for (const line of db.lines) {
    const bags = Math.floor(((Number(line.quotaKg) || 0) + (Number(line.compensatoryKg) || 0)) / 40);
    const key = `${line.period || ""}||${line.phase || ""}`;
    const g = groups.get(key) || { period: line.period || "", phase: line.phase || "", quotaKg: 0, bags: 0, factory: 0, warehouseIn: 0, consumed: 0, buyers: new Set() };
    g.quotaKg += Number(line.quotaKg) || 0;
    g.bags += bags;
    g.buyers.add(line.buyerCode);
    groups.set(key, g);
  }
  for (const s of db.scans) {
    const key = `${s.period || ""}||${s.phase || ""}`;
    const g = groups.get(key);
    if (!g) continue;
    if (s.type === "FACTORY_OUT") g.factory++;
    if (s.type === "WAREHOUSE_IN") g.warehouseIn++;
    if (s.type === "DAILY_OUT") g.consumed++;
  }
  const phases = [...groups.values()].map((g) => ({
    period: g.period,
    phase: g.phase,
    quotaKg: g.quotaKg,
    bags: g.bags,
    factory: g.factory,
    warehouseIn: g.warehouseIn,
    consumed: g.consumed,
    warehouseLeft: g.warehouseIn - g.consumed,
    quotaLeft: g.bags - g.consumed,
    buyers: g.buyers.size,
  }));
  const sum = (k) => phases.reduce((a, p) => a + p[k], 0);
  return {
    allocatedKg: sum("quotaKg"),
    bags: sum("bags"),
    consumedBags: sum("consumed"),
    consumedKg: sum("consumed") * 40,
    warehouseBags: sum("warehouseLeft"),
    factoryBags: sum("factory"),
    phases,
  };
}

function load() {
  try { return { ...empty(), ...JSON.parse(fs.readFileSync(file, "utf8")) }; }
  catch { return empty(); }
}
function save(db) {
  fs.writeFileSync(file, JSON.stringify({ buyers: db.buyers, lines: db.lines, scans: db.scans, leaves: db.leaves }, null, 2));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function authorized(req) {
  if (!token) return true;
  return req.headers["x-sync-token"] === token;
}

function html(db) {
  const r = report(db);
  const phaseRows = r.phases.map((p) => `<tr><td>${p.period}</td><td>${p.phase}</td><td>${p.quotaKg}</td><td>${p.bags}</td><td>${p.consumed}</td><td>${p.quotaLeft}</td><td>${p.warehouseLeft}</td><td>${p.buyers}</td></tr>`).join("");
  return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>سرور سهمیه آرد</title>
  <style>body{font-family:Tahoma,sans-serif;background:#0f172a;color:#e2e8f0;margin:24px} table{border-collapse:collapse;width:100%;background:#1e293b} td,th{border:1px solid #334155;padding:8px;text-align:right} h1{color:#5eead4}</style>
  <h1>سرور سهمیه آرد</h1>
  <p>تخصیص ${r.allocatedKg} کیلوگرم (${r.bags} کیسه) — مصرف ${r.consumedBags} کیسه — مانده انبار ${r.warehouseBags} کیسه — خروج کارخانه ${r.factoryBags} کیسه</p>
  <table><tr><th>دوره</th><th>مرحله</th><th>سهمیه کیلو</th><th>کیسه</th><th>مصرف</th><th>مانده سهمیه</th><th>مانده انبار</th><th>خریدار</th></tr>${phaseRows}</table>
  <p>خریدارها فقط داده خود را می‌گیرند. تغییر سهمیه فقط از نقش مدیر پذیرفته می‌شود.</p></html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Sync-Token");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (!authorized(req) && url.pathname.startsWith("/api/")) {
    res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "رمز سرور نادرست است" }));
    return;
  }
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/api/report")) {
    const db = load();
    if (url.pathname === "/api/report") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(report(db)));
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html(db));
    return;
  }
  if (req.method === "GET" && url.pathname === "/api/state") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(load()));
    return;
  }
  if (req.method === "POST" && (url.pathname === "/api/sync" || url.pathname === "/api/scans")) {
    try {
      const incoming = JSON.parse((await readBody(req)) || "{}");
      const next = merge(load(), incoming);
      save(next);
      const visible = filterFor(next, incoming.viewer || { role: "ADMIN" });
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(visible));
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: String(e.message || e) }));
    }
    return;
  }
  res.writeHead(404); res.end("not found");
});

if (process.argv[1] && process.argv[1].endsWith("sync-server.mjs")) {
  server.listen(port, "0.0.0.0", () => {
    const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === "IPv4" && !n.internal).map((n) => n.address);
    console.log(`سرور سهمیه آرد روی پورت ${port}`);
    console.log(`همین رایانه: http://127.0.0.1:${port}`);
    ips.forEach((ip) => console.log(`گوشی‌ها: http://${ip}:${port}`));
  });
}
