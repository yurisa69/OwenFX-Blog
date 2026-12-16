'use client';
import { useEffect, useState } from 'react';
export default function MonitoringSecretsForm() {
  const [status, setStatus] = useState('');
  const [configured, setConfigured] = useState<Record<string, boolean>>({});
  useEffect(() => { fetch('/api/admin/monitoring').then((r) => r.json()).then(setConfigured).catch(() => {}); }, []);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(['vercel_api_token','sentry_auth_token','gsc_service_account_json'].map((k) => [k, String(form.get(k) ?? '')]));
    const r = await fetch('/api/admin/monitoring', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json();
    setStatus(data.ok ? '已保存' : `保存失败：${data.error ?? ''}`);
    if (data.ok) fetch('/api/admin/monitoring').then((x) => x.json()).then(setConfigured);
  }
  const field = (name: string, label: string, done?: boolean) => (
    <label className="block text-sm">{label}{done ? '（已配置）' : '（未配置）'}<input name={name} type="password" autoComplete="off" className="mt-1 w-full rounded border bg-transparent px-3 py-2" placeholder="填入后保存，留空不修改" /></label>
  );
  return <form onSubmit={save} className="space-y-3">{field('vercel_api_token','速度监控 Vercel API Token',configured.vercel)}{field('sentry_auth_token','错误监控 Sentry Auth Token',configured.sentry)}{field('gsc_service_account_json','搜索收录 Search Console 服务账号 JSON',configured.gsc)}<button className="rounded border px-4 py-2 text-sm" type="submit">保存密钥</button>{status ? <p className="text-sm">{status}</p> : null}</form>;
}
