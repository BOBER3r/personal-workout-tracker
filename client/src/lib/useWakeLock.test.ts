import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWakeLock } from './useWakeLock';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useWakeLock', () => {
  it('no-ops cleanly when navigator.wakeLock is undefined', () => {
    // Ensure wakeLock is absent (jsdom default)
    const errorSpy = vi.spyOn(console, 'error');
    // navigator in jsdom has no wakeLock — this is the no-op branch
    const { unmount } = renderHook(() => useWakeLock());
    unmount();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('calls request("screen") when navigator.wakeLock is present', async () => {
    const releaseMock = vi.fn().mockResolvedValue(undefined);
    const requestMock = vi.fn().mockResolvedValue({ release: releaseMock });
    vi.stubGlobal('navigator', {
      ...navigator,
      wakeLock: { request: requestMock },
    });

    const { unmount } = renderHook(() => useWakeLock());
    // Flush the promise microtask so .then() runs
    await act(async () => {});

    expect(requestMock).toHaveBeenCalledWith('screen');
    unmount();
  });

  it('releases the sentinel on unmount', async () => {
    const releaseMock = vi.fn().mockResolvedValue(undefined);
    const requestMock = vi.fn().mockResolvedValue({ release: releaseMock });
    vi.stubGlobal('navigator', {
      ...navigator,
      wakeLock: { request: requestMock },
    });

    const { unmount } = renderHook(() => useWakeLock());
    await act(async () => {});
    unmount();
    // release is called asynchronously — flush again
    await act(async () => {});

    expect(releaseMock).toHaveBeenCalledTimes(1);
  });

  it('swallows a rejection from request() without throwing or console.error', async () => {
    const errorSpy = vi.spyOn(console, 'error');
    const requestMock = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    vi.stubGlobal('navigator', {
      ...navigator,
      wakeLock: { request: requestMock },
    });

    const { unmount } = renderHook(() => useWakeLock());
    await act(async () => {});
    unmount();

    expect(errorSpy).not.toHaveBeenCalled();
  });
});
