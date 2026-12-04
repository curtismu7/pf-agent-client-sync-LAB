// The header's Shelf link (owner, 2026-12-03): <ShelfLink/> inside TopMenu asks this lab's GET /api/shelf, which answers from SHELF_URL.
// The lab had neither the link nor the route, so the header had no way back to the Demo Shelf.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import React from 'react';
import App from '../src/App.jsx';

function stubFetch(shelf) {
  const fn = vi.fn(async (url) => {
    const path = new URL(url, 'http://x').pathname;
    const body = path === '/api/shelf' ? shelf : path === '/api/info' ? { source: 'mock', realAvailable: false, aiAgentTag: '_pf_system_tag_ai_agent' } : {};
    return { ok: true, status: 200, json: () => Promise.resolve(body) };
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Shelf link in the header', () => {
  it('shows exactly one Shelf link in the header, opening the Demo Shelf from /api/shelf in a new tab', async () => {
    stubFetch({ shelfUrl: 'https://shelf.example:8443/demo-shelf' });
    render(<App />);
    const header = document.querySelector('header.shell-bar');
    const link = await within(header).findByRole('link', { name: 'Shelf' });
    expect(link.getAttribute('href')).toBe('https://shelf.example:8443/demo-shelf');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(within(header).getAllByRole('link', { name: 'Shelf' })).toHaveLength(1);
  });

  it('without a shelf URL there is no link, never a broken one', async () => {
    const fn = stubFetch({ shelfUrl: null });
    render(<App />);
    await vi.waitFor(() => expect(fn.mock.calls.some(([u]) => u === '/api/shelf')).toBe(true));
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(screen.queryByRole('link', { name: 'Shelf' })).toBeNull();
  });
});
