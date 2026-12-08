// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSnapshot, Session } from '../types.ts';
import { useMatchSession } from './useMatchSession.ts';

const readFeatures = vi.fn<() => Promise<{ starGrunt: boolean; dirtside: boolean }>>();
vi.mock('./starGruntApi.ts', () => ({ readFeatures: () => readFeatures() }));
const get = vi.fn<(path: string, token?: string) => Promise<unknown>>();
const post = vi.fn<(path: string, body?: unknown, token?: string) => Promise<unknown>>();
// The storage helpers and error shape stay real; only requests leave the process.
vi.mock('./api.ts', async (importActual) => ({
  ...await importActual<typeof import('./api.ts')>(),
  get: (path: string, token?: string) => get(path, token),
  post: (path: string, body?: unknown, token?: string) => post(path, body, token),
}));
const hub: {
  notify?: (matchId: string, version: number, reason: string) => void;
  reconnected?: (connectionId?: string) => void;
  invoke?: (method: string, ...args: unknown[]) => Promise<unknown>;
} = {};
vi.mock('@microsoft/signalr', () => {
  class HubConnectionBuilder {
    withUrl() { return this; }
    withAutomaticReconnect() { return this; }
    build() {
      return {
        on: (event: string, handler: (matchId: string, version: number, reason: string) => void) => {
          if (event === 'MatchSnapshotChanged') hub.notify = handler;
        },
        onreconnecting: () => undefined,
        onclose: () => undefined,
        onreconnected: (handler: (connectionId?: string) => void) => { hub.reconnected = handler; },
        start: () => Promise.resolve(),
        stop: () => Promise.resolve(),
        invoke: (method: string, ...args: unknown[]) => hub.invoke ? hub.invoke(method, ...args) : Promise.resolve(),
      };
    }
  }
  return { HubConnectionBuilder };
});
const storedSession: Session = { matchId: 'match-test', participantId: 'participant-test', participantToken: 'token-test', joinCode: 'TEST' };
function snapshot(version: number): MatchSnapshot { return { matchId: 'match-test', joinCode: 'TEST', name: 'Test Match', phase: 'FleetSetup', turnNumber: 1, rulesProfileKey: 'custom', tableWidth: 72, tableDepth: 48, participants: [], fleets: [], matchLog: [], version } as unknown as MatchSnapshot; }
beforeEach(() => { localStorage.clear(); readFeatures.mockReset().mockResolvedValue({ starGrunt: false, dirtside: false }); get.mockReset(); post.mockReset(); hub.notify = undefined; hub.reconnected = undefined; hub.invoke = undefined; });

describe('useMatchSession', () => {
  it('test_01_reads_the_stored_session_and_display_name', () => { localStorage.setItem('forcesignal.session', JSON.stringify(storedSession)); localStorage.setItem('forcesignal.display-name', JSON.stringify('Captain')); const { result } = renderHook(() => useMatchSession()); expect(result.current.session).toEqual(storedSession); expect(result.current.displayName).toBe('Captain'); });
  it('test_02_an_older_snapshot_never_replaces_a_newer_one', () => { const { result } = renderHook(() => useMatchSession()); act(() => { result.current.applySnapshot(snapshot(5)); result.current.applySnapshot(snapshot(4)); }); expect(result.current.snapshot?.version).toBe(5); act(() => { result.current.applySnapshot(null); result.current.applySnapshot(snapshot(1)); }); expect(result.current.snapshot?.version).toBe(1); });
  it('test_03_run_refuses_a_second_action_while_one_is_in_flight', async () => { const { result } = renderHook(() => useMatchSession()); let resolve!: () => void; const first = vi.fn(() => new Promise<void>((done) => { resolve = done; })); const second = vi.fn(() => Promise.resolve()); act(() => { result.current.run(first); result.current.run(second); }); expect(result.current.busy).toBe(true); expect(second).not.toHaveBeenCalled(); await act(async () => { resolve(); await Promise.resolve(); }); expect(result.current.busy).toBe(false); });
  it('test_04_a_failed_action_becomes_an_error_notice', async () => { const { result } = renderHook(() => useMatchSession()); await act(async () => { result.current.run(() => Promise.reject(new Error('Nope.'))); await new Promise((resolve) => setTimeout(resolve, 0)); }); expect(result.current.message).toContain('Nope.'); expect(result.current.notice.tone).toBe('error'); });
  it('test_05_clearing_the_local_state_calls_the_app_callback_after_the_storage_keys', () => { localStorage.setItem('forcesignal.session', JSON.stringify(storedSession)); const callback = vi.fn(() => expect(localStorage.getItem('forcesignal.session')).toBeNull()); const { result } = renderHook(() => useMatchSession({ onLocalStateCleared: callback })); act(() => result.current.clearLocalMatchState()); expect(callback).toHaveBeenCalledTimes(1); expect(result.current.snapshot).toBeNull(); });
  it('test_06_a_failed_feature_read_is_reported_and_a_good_one_calls_onFeatures', async () => { const onFeatures = vi.fn(); readFeatures.mockRejectedValueOnce(new Error('offline')); const { result } = renderHook(() => useMatchSession({ onFeatures })); await act(async () => { await Promise.resolve(); }); expect(result.current.featuresUnread).toBe(true); readFeatures.mockResolvedValueOnce({ starGrunt: true, dirtside: false }); await act(async () => { result.current.loadFeatures(); await Promise.resolve(); }); expect(result.current.featuresUnread).toBe(false); expect(onFeatures).toHaveBeenCalledWith({ starGrunt: true, dirtside: false }); });
});
