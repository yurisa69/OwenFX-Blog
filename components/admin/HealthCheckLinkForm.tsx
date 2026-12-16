'use client';
import { useState } from 'react';
export default function HealthCheckLinkForm() {
  const [url, setUrl] = useState('');
  const [saved, setSaved] = useState('');
  return <div className="space-y-3"><label className="block text-sm">域名加路径<input value={url} onChange={(e) => setUrl(e.target.value)} className="mt-1 w-full rounded border bg-transparent px-3 py-2" placeholder="https://域名/api/health" /></label><button className="rounded border px-4 py-2 text-sm" type="button" onClick={() => setSaved(url.trim())}>保存</button>{saved ? <div className="flex flex-wrap gap-2 text-sm"><a className="underline" href={saved} target="_blank" rel="noreferrer">连通测试</a></div> : null}</div>;
}
