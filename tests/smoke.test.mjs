import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
test('冒烟：关键页面存在',()=>{for(const f of ['app/(site)/page.tsx','app/(site)/articles/[id]/page.tsx','app/(site)/login/page.tsx','components/ArticleComments.tsx'])assert.ok(fs.existsSync(f),f);});
