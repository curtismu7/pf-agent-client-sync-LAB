import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import App from '../src/App.jsx';

let infoSource = 'mock';
let infoRealAvailable = false;
let infoGate = null; // a promise that holds /api/info, to test Mock first and REAL after it answers
function mockFetch(route) {
  if (route === '/api/info') {
    return { source: infoSource, realAvailable: infoRealAvailable, aiAgentTag: '_pf_system_tag_ai_agent' };
  }
  if (route === '/api/mode') return { source: 'real', realAvailable: true };
  if (route === '/api/pf/inventory') {
    return { reportName: 'r', generatedAt: '2026-11-18T00:00:00Z', totalClients: 5, matchedClients: 2, clients: [] };
  }
  if (route === '/api/idm/agents') return { agents: [] };
  if (route === '/api/pf/ai-agents') {
    return { source: 'mock', aiAgentTag: '_pf_system_tag_ai_agent', agents: [{ clientId: 'a1', name: 'A1', grantTypes: ['client_credentials'], scopes: ['x'], owner: 'o', enabled: true }] };
  }
  if (route === '/api/sync/runs') return { runs: [] };
  if (route === '/api/idm/audit') return { audit: [] };
  if (route === '/api/sync/run') return { runId: 'sync-001', agentsMatched: 2, created: 2, updated: 0, actions: [] };
  return {};
}

beforeEach(() => {
  infoSource = 'mock'; infoRealAvailable = false; infoGate = null;
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const path = new URL(url, 'http://x').pathname;
    if (path === '/api/info' && infoGate) await infoGate;
    return { ok: true, json: () => Promise.resolve(mockFetch(path)) };
  }));
});

describe('App', () => {
  it('renders the shell bar, the MOCK modal and sync KPIs in mock mode; the old banner is gone', async () => {
    render(<App />);
    expect(screen.getByText(/PF Agent Client Sync LAB/)).toBeTruthy();
    expect((await screen.findByTestId('mode-modal')).getAttribute('data-mode')).toBe('mock');
    expect(screen.getByTestId('mode-modal').textContent).toMatch(/MOCK/);
    expect(screen.getByTestId('mode-modal').textContent).toMatch(/mocks the PingFederate 13\.1 admin API and PingIDM; the demo clients are synthetic\. The _pf_system_tag_ai_agent tag name is real\./);
    expect(document.querySelector('.sim-banner')).toBeNull();
    await waitFor(() => expect(screen.getByText('2')).toBeTruthy());
    expect(screen.getByText(/tagged AI agents/)).toBeTruthy();
    expect(screen.getByText(/Mode:/)).toBeTruthy();
  });

  it('runs the sync from the button', async () => {
    render(<App />);
    const btn = await waitFor(() => screen.getByText(/Run one-way sync/));
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByText(/2 agents matched/)).toBeTruthy());
  });

  it('shows the PF clients table', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('PF clients'));
    await waitFor(() => expect(screen.getByText('a1')).toBeTruthy());
    expect(screen.getAllByText(/_pf_system_tag_ai_agent/).length).toBeGreaterThan(0);
  });

  it('Got it closes the modal; a re-render in the same session does not show it again', async () => {
    const { unmount } = render(<App />);
    fireEvent.click(await screen.findByTestId('mode-modal-ok'));
    expect(screen.queryByTestId('mode-modal')).toBeNull();
    unmount();
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Mode:/)).toBeTruthy());
    expect(screen.queryByTestId('mode-modal')).toBeNull();
  });

  it('shows no modal until /api/info answers, and none when it fails (the mode is not known)', async () => {
    let release;
    infoGate = new Promise((r) => { release = r; });
    const { unmount } = render(<App />);
    expect(screen.queryByTestId('mode-modal')).toBeNull();
    release();
    expect((await screen.findByTestId('mode-modal')).getAttribute('data-mode')).toBe('mock');
    unmount();
    sessionStorage.clear();
    fetch.mockImplementation(async (url) => {
      if (new URL(url, 'http://x').pathname === '/api/info') throw new Error('down');
      return { ok: true, json: () => Promise.resolve({}) };
    });
    render(<App />);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('mode-modal')).toBeNull();
  });

  it('a lab already in Real shows no modal first and REAL once /api/info answers', async () => {
    infoSource = 'real'; infoRealAvailable = true;
    let release;
    infoGate = new Promise((r) => { release = r; });
    render(<App />);
    expect(screen.queryByTestId('mode-modal')).toBeNull();
    release();
    await waitFor(() => expect(screen.getByTestId('mode-modal').getAttribute('data-mode')).toBe('real'));
    expect(screen.getByTestId('mode-modal').textContent).toMatch(/REAL/);
    expect(screen.getByTestId('mode-modal').textContent).toMatch(/Reads your real PingFederate admin API, read-only \(no writes, no client secrets\)\. Run sync is a preview only: PingIDM stays simulated and nothing is created in it\./);
  });

  it('switching Mock to Real after dismissing MOCK shows the REAL modal', async () => {
    infoRealAvailable = true;
    render(<App />);
    fireEvent.click(await screen.findByTestId('mode-modal-ok'));
    await waitFor(() => expect(screen.getByTestId('mode-select').querySelector('[data-testid="mode-real"]').disabled).toBe(false));
    fireEvent.change(screen.getByTestId('mode-select'), { target: { value: 'real' } });
    await waitFor(() => expect(screen.getByTestId('mode-modal').getAttribute('data-mode')).toBe('real'));
  });
});
