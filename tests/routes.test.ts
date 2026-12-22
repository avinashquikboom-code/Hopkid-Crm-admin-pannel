import { matchPath } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SIDEBAR_NAV } from '@/app/navigation';
import { SHELL_ROUTES } from '@/app/routes';

const paths = SHELL_ROUTES.map((r) => r.path);
const navPaths = SIDEBAR_NAV.flatMap((g) => [g.path, ...(g.children ?? []).map((c) => c.path)]).filter(
  (p): p is string => Boolean(p)
);

describe('routes', () => {
  it.each(navPaths)('sidebar link %s has a page', (navPath) => {
    expect(paths.some((path) => matchPath(path, navPath))).toBe(true);
  });

  it('declares each path once', () => {
    const lower = paths.map((p) => p.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
  });
});
