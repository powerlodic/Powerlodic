import React, { useEffect, useState } from 'react';

const availabilityCache = new Map<string, boolean>();

/**
 * Safely probes whether a binary .glb asset actually exists at the given relative URL.
 * Validates HTTP status, avoids Vite/GitHub Pages HTML fallbacks, and checks the
 * binary glTF magic header ("glTF" = 0x67 0x6C 0x54 0x46).
 */
export function useModelExists(url: string): boolean {
  const [exists, setExists] = useState<boolean>(() => availabilityCache.get(url) ?? false);

  useEffect(() => {
    if (availabilityCache.has(url)) {
      setExists(availabilityCache.get(url) ?? false);
      return;
    }

    let cancelled = false;

    async function probe() {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: { Range: 'bytes=0-15' },
          cache: 'no-store',
        });

        if (!response.ok) {
          availabilityCache.set(url, false);
          if (!cancelled) setExists(false);
          return;
        }

        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('text/html')) {
          availabilityCache.set(url, false);
          if (!cancelled) setExists(false);
          return;
        }

        const buffer = await response.arrayBuffer();
        if (buffer.byteLength < 4) {
          availabilityCache.set(url, false);
          if (!cancelled) setExists(false);
          return;
        }

        const header = new Uint8Array(buffer, 0, 4);
        // Binary GLB magic bytes: 'g', 'l', 'T', 'F'
        const isGlb =
          header[0] === 0x67 &&
          header[1] === 0x6c &&
          header[2] === 0x54 &&
          header[3] === 0x46;

        availabilityCache.set(url, isGlb);
        if (!cancelled) setExists(isGlb);
      } catch {
        availabilityCache.set(url, false);
        if (!cancelled) setExists(false);
      }
    }

    void probe();

    return () => {
      cancelled = true;
    };
  }, [url]);

  return exists;
}

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Safety ErrorBoundary for custom external GLB loaders.
 * Guarantees the app automatically drops back to the built-in PBR scene if a GLB fails to parse.
 */
export class ModelErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    // Fallback rendered cleanly without crashing the 3D scene
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
