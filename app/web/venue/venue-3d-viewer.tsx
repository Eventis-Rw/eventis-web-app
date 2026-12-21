"use client";

import { useEffect, useMemo, useRef } from "react";
import { buildVenue3DHtml } from "./scene3d";
import type { VenueDimensions, VenueLayoutItem } from "./types";

export function Venue3DViewer({
  items,
  dims,
  selectedIds = [],
  height = 520,
  onSelectItem,
}: {
  items: VenueLayoutItem[];
  dims: VenueDimensions;
  selectedIds?: string[];
  height?: number;
  onSelectItem?: (itemId: string) => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const loadedRef = useRef(false);

  // Build initial HTML once so subsequent 2D changes stream smoothly via postMessage without reloading WebGL.
  const initialHtml = useMemo(
    () => buildVenue3DHtml(items, dims, selectedIds, "overview"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (!loadedRef.current || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: "eventis:3d:update",
        payload: { items, dims, selectedIds },
      },
      "*",
    );
  }, [items, dims, selectedIds]);

  useEffect(() => {
    if (!onSelectItem) return;
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "eventis:3d:select" && typeof e.data.itemId === "string") {
        onSelectItem(e.data.itemId);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [onSelectItem]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height,
        borderRadius: 16,
        overflow: "hidden",
        border: "1px solid rgba(255,255,255,0.12)",
        background: "#090b10",
      }}
    >
      <iframe
        ref={iframeRef}
        title="Eventis 3D Venue Preview"
        srcDoc={initialHtml}
        sandbox="allow-scripts"
        onLoad={() => {
          loadedRef.current = true;
          iframeRef.current?.contentWindow?.postMessage(
            {
              type: "eventis:3d:update",
              payload: { items, dims, selectedIds },
            },
            "*",
          );
        }}
        style={{ width: "100%", height: "100%", border: 0, display: "block" }}
      />
    </div>
  );
}
