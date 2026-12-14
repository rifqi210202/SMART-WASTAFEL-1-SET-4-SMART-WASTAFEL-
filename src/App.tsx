import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, X } from 'lucide-react';
import {
  CameraPresetId,
  DEFAULT_VANITY_CONFIG,
  formatBytes,
  MOCKUP_REFERENCE_URL,
  VanityConfig,
} from './three/vanitySpec';
import { ModelMetrics } from './three/buildVanityAssembly';
import { GlbExportResult } from './three/exportGlb';
import { VanityViewport, VanityViewportHandle } from './components/VanityViewport';
import { ControlDock, DockTab } from './components/ControlDock';

export default function App() {
  const viewportRef = useRef<VanityViewportHandle | null>(null);

  const [config, setConfig] = useState<VanityConfig>(DEFAULT_VANITY_CONFIG);
  const [activeTab, setActiveTab] = useState<DockTab>('camera');
  const [dockOpen, setDockOpen] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);

  const [metrics, setMetrics] = useState<ModelMetrics | null>(null);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<GlbExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Reference mockup overlay (defaults to user's attached mockup photo on click)
  const [mockupUrl, setMockupUrl] = useState<string | null>(null);
  const [mockupIsBlob, setMockupIsBlob] = useState(false);
  const [mockupOpacity, setMockupOpacity] = useState(0.5);

  const handleUpdateConfig = useCallback((patch: Partial<VanityConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleExportGlb = useCallback(async () => {
    if (!viewportRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const result = await viewportRef.current.exportGlb();
      setLastExport(result);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor file GLB.');
    } finally {
      setExporting(false);
    }
  }, [exporting]);

  const handleToggleAttachedMockup = useCallback(() => {
    setMockupUrl((prev) => {
      if (prev) {
        if (mockupIsBlob) URL.revokeObjectURL(prev);
        setMockupIsBlob(false);
        return null;
      }
      setMockupIsBlob(false);
      return MOCKUP_REFERENCE_URL;
    });
  }, [mockupIsBlob]);

  const handleUploadMockup = useCallback(
    (file: File) => {
      const objectUrl = URL.createObjectURL(file);
      setMockupUrl((prev) => {
        if (prev && mockupIsBlob) URL.revokeObjectURL(prev);
        return objectUrl;
      });
      setMockupIsBlob(true);
    },
    [mockupIsBlob],
  );

  const handleClearMockup = useCallback(() => {
    setMockupUrl((prev) => {
      if (prev && mockupIsBlob) URL.revokeObjectURL(prev);
      return null;
    });
    setMockupIsBlob(false);
  }, [mockupIsBlob]);

  // Keyboard shortcut 'H' to hide/show bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (mockupUrl && mockupIsBlob) URL.revokeObjectURL(mockupUrl);
    };
  }, [mockupUrl, mockupIsBlob]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#F4F3F0]">
      {/* Full-viewport 100% unobstructed 3D scene */}
      <VanityViewport
        ref={viewportRef}
        config={config}
        cameraPreset={cameraPreset}
        cameraRequestNonce={cameraRequestNonce}
        onMetricsReady={setMetrics}
      />

      {/* Optional Reference Mockup Overlay (non-blocking so user can orbit underneath) */}
      {mockupUrl && (
        <div
          className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center p-12"
          aria-label="Overlay gambar mockup referensi"
        >
          <img
            src={mockupUrl}
            alt="Mockup referensi 4 wastafel"
            referrerPolicy="no-referrer"
            style={{ opacity: mockupOpacity }}
            className="max-w-[78vw] max-h-[72vh] object-contain rounded-lg border border-neutral-400/50 shadow-sm"
          />
        </div>
      )}

      {/* Minimal Top Bar: Title + specs on left, Mockup comparison + single primary GLB export CTA on right */}
      <header className="fixed top-0 inset-x-0 z-20 pointer-events-none px-4 sm:px-5 py-3.5 flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col px-3.5 py-2 rounded-lg bg-[#FAF9F6]/94 border border-neutral-300/85 shadow-xs">
          <h1
            className="text-sm sm:text-base font-semibold tracking-tight text-neutral-950 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Set 4 Wastafel &amp; Cermin 3D
          </h1>
          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-600">
            <span>1 Meja 3-Bay</span>
            <span aria-hidden="true">·</span>
            <span>4 Kran Sensor Panas/Dingin</span>
            <span aria-hidden="true">·</span>
            <span>1 Cermin Kuningan LED</span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5 shrink-0">
          {mockupUrl ? (
            <button
              type="button"
              onClick={handleClearMockup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAF9F6]/95 border border-neutral-300 text-xs font-medium text-neutral-800 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tutup Mockup</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleAttachedMockup}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAF9F6]/95 border border-neutral-300 text-xs font-medium text-neutral-700 hover:text-neutral-950 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bandingkan Mockup</span>
            </button>
          )}

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportGlb}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-60 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{exporting ? 'Menyiapkan GLB...' : 'Unduh GLB'}</span>
          </button>
        </div>
      </header>

      {/* Brief non-intrusive export success confirmation beneath top-right CTA */}
      {lastExport && (
        <div
          role="status"
          className="fixed top-16 right-5 z-20 px-3.5 py-2 rounded-lg bg-[#FAF9F6]/96 border border-neutral-300 shadow-sm text-xs text-neutral-800 flex items-center gap-2.5"
        >
          <span className="font-mono tabular-nums">
            {lastExport.filename} ({formatBytes(lastExport.byteLength)})
          </span>
          <button
            type="button"
            onClick={() => setLastExport(null)}
            aria-label="Tutup notifikasi ekspor"
            className="text-neutral-400 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        config={config}
        activeTab={activeTab}
        dockOpen={dockOpen}
        cameraPreset={cameraPreset}
        metrics={metrics}
        exporting={exporting}
        lastExport={lastExport}
        exportError={exportError}
        mockupUrl={mockupUrl}
        mockupOpacity={mockupOpacity}
        onTabChange={setActiveTab}
        onToggleDock={() => setDockOpen((prev) => !prev)}
        onUpdateConfig={handleUpdateConfig}
        onSelectCamera={handleSelectCamera}
        onExportGlb={handleExportGlb}
        onToggleAttachedMockup={handleToggleAttachedMockup}
        onUploadMockup={handleUploadMockup}
        onClearMockup={handleClearMockup}
        onMockupOpacityChange={setMockupOpacity}
      />
    </main>
  );
}
