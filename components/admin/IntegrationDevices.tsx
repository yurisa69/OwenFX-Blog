'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { formatChineseDateLocal, formatChineseDateTime } from '@/lib/date';
import LoadingSpinner from '@/components/LoadingSpinner';

type Device = {
  id: string;
  name: string;
  scopes: string[];
  active: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
};

export default function IntegrationDevices() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [name, setName] = useState('ChatGPT 文章导入');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [siteOrigin, setSiteOrigin] = useState('');
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  async function load() {
    const response = await fetch('/api/admin/integrations/devices', { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '授权设备读取失败');
    setDevices(result.devices || []);
    setCurrentTime(Date.now());
  }

  useEffect(() => {
    void load().catch(error => setMessage(error instanceof Error ? error.message : '读取失败'));
  }, []);

  async function createDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setToken('');
    try {
      const response = await fetch('/api/admin/integrations/devices', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '创建授权失败');
      setToken(result.token);
      await load();
      setMessage('授权创建成功。请立即复制密钥；离开此页面后无法再次查看。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '创建授权失败');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!window.confirm('确定撤销这项授权？撤销后使用该密钥的导入请求将立即失效。')) return;
    const response = await fetch('/api/admin/integrations/devices', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || '撤销失败');
      return;
    }
    await load();
    setMessage('授权已撤销；之后可以恢复，或永久删除。');
  }

  async function restore(id: string) {
    if (!window.confirm('确定恢复这项授权？恢复后该密钥将重新具备文章导入权限。')) return;
    const response = await fetch('/api/admin/integrations/devices', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || '恢复失败');
      return;
    }
    await load();
    setMessage('授权已恢复');
  }

  async function deleteRevoked(id: string) {
    if (!window.confirm('确定永久删除这条已撤销的授权记录？删除后无法恢复。')) return;
    const response = await fetch('/api/admin/integrations/devices', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, action: 'delete' }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || '删除失败');
      return;
    }
    await load();
    setMessage('授权记录已永久删除');
  }

  async function copyToken() {
    await navigator.clipboard.writeText(token);
    setMessage('授权密钥已复制');
  }

  const endpoint = siteOrigin ? `${siteOrigin}/api/integrations/v1/articles/import` : '/api/integrations/v1/articles/import';

  return <div className="space-y-5">
    <section className="admin-panel space-y-3">
      <h2 className="font-semibold">创建 ChatGPT 导入授权</h2>
      <p className="text-sm opacity-70">每个授权仅允许导入文章草稿，默认 365 天过期。密钥只在创建时显示一次；撤销后可恢复，已撤销的记录也可以永久删除。</p>
      <form onSubmit={createDevice} className="flex flex-wrap gap-2">
        <input className="admin-input min-w-[220px] flex-1" value={name} onChange={event => setName(event.target.value)} maxLength={100} required aria-label="设备名称"/>
        <button className="owenfx-btn owenfx-btn-primary" disabled={busy}>{busy ? <><LoadingSpinner size={14} className="mr-1.5" />创建中…</> : '创建授权密钥'}</button>
      </form>
      {token && <div className="rounded-xl border p-3 space-y-2" style={{ borderColor: 'var(--accent)' }}>
        <p className="text-sm font-medium">新授权密钥（仅显示这一次）</p>
        <code className="block break-all text-xs">{token}</code>
        <button type="button" className="owenfx-btn owenfx-btn-ghost" onClick={() => void copyToken()}>复制密钥</button>
      </div>}
    </section>

    <section className="admin-panel space-y-3">
      <h2 className="font-semibold">导入接口</h2>
      <p className="text-xs opacity-70">将 OpenAPI Schema 导入支持 Actions / OpenAPI 的 ChatGPT 连接器，并配置下面的 Bearer 授权。</p><a className="text-sm underline" href="https://raw.githubusercontent.com/yurisa69/OwenFX-Blog/main/docs/openapi/owenfx-article-import.yaml" target="_blank" rel="noreferrer">打开 OwenFX OpenAPI Schema</a>
      <code className="block break-all rounded-lg p-3 text-xs" style={{ background: 'var(--bg-secondary)' }}>{endpoint}</code>
      <pre className="overflow-x-auto rounded-lg p-3 text-xs leading-6" style={{ background: 'var(--bg-secondary)' }}>{`POST ${endpoint}
Authorization: Bearer <你的授权密钥>
Content-Type: application/json

{
  "title": "文章标题",
  "slug": "article-slug",
  "excerpt": "文章摘要",
  "markdown": "# 文章标题\\n\\n文章正文",
  "category": "tutorials",
  "tags": ["windows", "guide"],
  "request_id": "chatgpt-unique-request-id"
}`}</pre>
      <p className="text-xs opacity-60">接口只创建草稿，不会直接发布。分类和标签必须使用 OwenFX 中已经存在的 slug。</p>
    </section>

    <section className="admin-panel space-y-3">
      <h2 className="font-semibold">已授权设备</h2>
      {!devices.length ? <p className="text-sm opacity-60">尚未创建导入授权。</p> : devices.map(device => {
        const expired = Boolean(currentTime !== null && device.expires_at && new Date(device.expires_at).getTime() <= currentTime);
        const status = device.active ? (expired ? '已过期' : '已启用') : '已撤销';
        return <div key={device.id} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
          <div className="min-w-0">
            <p className="font-medium text-sm">{device.name} <span className="ml-2 text-xs opacity-65">{status}</span></p>
            <p className="text-xs opacity-60">{device.scopes.join(', ')} · {device.last_used_at ? `最近使用 ${formatChineseDateTime(device.last_used_at)}` : '尚未使用'} · {device.expires_at ? `有效期至 ${formatChineseDateLocal(device.expires_at)}` : '无过期时间'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {device.active ? <button type="button" className="admin-nav-link" onClick={() => void revoke(device.id)}>撤销授权</button> : <>
              {!expired && <button type="button" className="admin-nav-link" onClick={() => void restore(device.id)}>恢复授权</button>}
              <button type="button" className="admin-nav-link" onClick={() => void deleteRevoked(device.id)}>永久删除</button>
            </>}
          </div>
        </div>;
      })}
    </section>
    <p className="text-sm" aria-live="polite">{message}</p>
  </div>;
}
