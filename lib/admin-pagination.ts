// 后台列表统一分页：每页 100 条，page 从 1 开始。
// 接口必须返回 total，前端据此翻页，避免静默截断超过上限的记录。
export const ADMIN_PAGE_SIZE = 100;

export function parseAdminPage(request: Request): number {
  const raw = Number(new URL(request.url).searchParams.get('page'));
  return Number.isInteger(raw) && raw >= 1 ? raw : 1;
}

export function parseAdminPageParam(value: string | string[] | undefined): number {
  const raw = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(raw) && raw >= 1 ? raw : 1;
}

export function adminPageRange(page: number): { from: number; to: number } {
  const from = (page - 1) * ADMIN_PAGE_SIZE;
  return { from, to: from + ADMIN_PAGE_SIZE - 1 };
}
