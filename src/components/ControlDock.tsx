import { useRef } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Droplets,
  ImagePlus,
  Layers,
  Palette,
  Power,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ActiveBasinSelection,
  BASIN_STYLE_OPTIONS,
  CAMERA_PRESETS,
  CameraPresetId,
  computeThermalReadout,
  COUNTERTOP_FINISH_OPTIONS,
  FAUCET_FINISH_OPTIONS,
  formatBytes,
  MAX_TEMP_C,
  MIN_TEMP_C,
  MIRROR_STYLE_OPTIONS,
  VanityConfig,
} from '../three/vanitySpec';
import { ModelMetrics } from '../three/buildVanityAssembly';
import { GlbExportResult } from '../three/exportGlb';

export type DockTab = 'camera' | 'sensor' | 'material' | 'export';

interface ControlDockProps {
  config: VanityConfig;
  activeTab: DockTab;
  dockOpen: boolean;
  cameraPreset: CameraPresetId;
  metrics: ModelMetrics | null;
  exporting: boolean;
  lastExport: GlbExportResult | null;
  exportError: string | null;
  mockupUrl: string | null;
  mockupOpacity: number;
  onTabChange: (tab: DockTab) => void;
  onToggleDock: () => void;
  onUpdateConfig: (patch: Partial<VanityConfig>) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onExportGlb: () => void;
  onToggleAttachedMockup: () => void;
  onUploadMockup: (file: File) => void;
  onClearMockup: () => void;
  onMockupOpacityChange: (val: number) => void;
}

const DOCK_TABS: Array<{ id: DockTab; label: string; icon: typeof Camera }> = [
  { id: 'camera', label: 'Kamera & Bedah', icon: Camera },
  { id: 'sensor', label: 'Sensor & Air', icon: Droplets },
  { id: 'material', label: 'Material', icon: Palette },
  { id: 'export', label: 'Ekspor GLB', icon: Download },
];

const BASIN_SELECTORS: Array<{ id: ActiveBasinSelection; label: string }> = [
  { id: 'all', label: 'Semua (4)' },
  { id: 0, label: '1' },
  { id: 1, label: '2' },
  { id: 2, label: '3' },
  { id: 3, label: '4' },
];

export function ControlDock({
  config,
  activeTab,
  dockOpen,
  cameraPreset,
  metrics,
  exporting,
  lastExport,
  exportError,
  mockupUrl,
  mockupOpacity,
  onTabChange,
  onToggleDock,
  onUpdateConfig,
  onSelectCamera,
  onExportGlb,
  onToggleAttachedMockup,
  onUploadMockup,
  onClearMockup,
  onMockupOpacityChange,
}: ControlDockProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const thermal = computeThermalReadout(config.waterTempC);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(920px,95vw)] pointer-events-none flex flex-col items-center">
      {/* Collapse / Expand toggle handle attached to top center of bottom dock */}
      <button
        type="button"
        onClick={onToggleDock}
        aria-expanded={dockOpen}
        aria-label={dockOpen ? 'Sembunyikan panel kontrol' : 'Tampilkan panel kontrol'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAF9F6]/95 border border-neutral-300/90 text-xs font-medium text-neutral-700 hover:text-neutral-950 hover:bg-white shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {dockOpen ? (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sembunyikan Kontrol</span>
          </>
        ) : (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tampilkan Kontrol</span>
          </>
        )}
      </button>

      {/* Main Collapsible Bottom Control Dock (solid/semi-opaque, zero backdrop-blur over WebGL) */}
      <div
        className={`pointer-events-auto w-full rounded-xl bg-[#FAF9F6]/96 border border-neutral-300/90 shadow-lg transition-all duration-200 overflow-hidden ${
          dockOpen
            ? 'opacity-100 translate-y-0 max-h-[380px]'
            : 'opacity-0 translate-y-4 max-h-0 pointer-events-none border-transparent'
        }`}
      >
        {/* Dock Tab Row */}
        <div
          role="tablist"
          aria-label="Kontrol model 3D wastafel"
          className="flex items-center justify-between gap-2 px-4 py-2 border-b border-neutral-200/90 overflow-x-auto"
        >
          <div className="flex items-center gap-1">
            {DOCK_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            <span>286 × 58 × 204 cm</span>
            <span aria-hidden="true">·</span>
            <span>4 Kran Sensor</span>
            {metrics && (
              <>
                <span aria-hidden="true">·</span>
                <span>{metrics.meshCount} mesh</span>
              </>
            )}
          </div>
        </div>

        {/* Active Tab Body */}
        <div className="px-4 py-3.5">
          {activeTab === 'camera' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Camera angle presets */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-500">Sudut Kamera</span>
                <div className="flex items-center flex-wrap gap-1.5">
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((presetId) => {
                    const preset = CAMERA_PRESETS[presetId];
                    const active = cameraPreset === presetId;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => onSelectCamera(presetId)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-neutral-900 text-white'
                            : 'bg-neutral-200/75 text-neutral-700 hover:bg-neutral-300/80 hover:text-neutral-950'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Exploded assembly slider + Mirror LED toggle */}
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex flex-col gap-1.5 min-w-[200px]">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="exploded-slider"
                      className="font-medium text-neutral-600 inline-flex items-center gap-1"
                    >
                      <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tampilan Meledak</span>
                    </label>
                    <span className="font-mono tabular-nums text-neutral-800">
                      {Math.round(config.explodedAmount * 100)}%
                    </span>
                  </div>
                  <input
                    id="exploded-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(config.explodedAmount * 100)}
                    onChange={(e) =>
                      onUpdateConfig({ explodedAmount: Number(e.target.value) / 100 })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onUpdateConfig({ mirrorLedOn: !config.mirrorLedOn })}
                  aria-pressed={config.mirrorLedOn}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.mirrorLedOn
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-white border-neutral-300 text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>LED Cermin: {config.mirrorLedOn ? 'Nyala' : 'Mati'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'sensor' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Automatic IR Sensor Activation + Basin selector */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ sensorActive: !config.sensorActive })}
                  aria-pressed={config.sensorActive}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.sensorActive
                      ? 'bg-sky-700 text-white hover:bg-sky-800'
                      : 'bg-neutral-900 text-white hover:bg-neutral-800'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {config.sensorActive ? 'Matikan Sensor Otomatis' : 'Aktifkan Sensor Otomatis'}
                  </span>
                </button>

                <div className="flex items-center gap-1 p-0.5 rounded-md bg-neutral-200/80">
                  {BASIN_SELECTORS.map((item) => {
                    const selected = config.activeBasin === item.id;
                    return (
                      <button
                        key={String(item.id)}
                        type="button"
                        onClick={() => onUpdateConfig({ activeBasin: item.id })}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selected
                            ? 'bg-white text-neutral-950 shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hot & Cold Mixer Temperature Control */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex flex-col gap-1.5 min-w-[245px]">
                  <div className="flex items-center justify-between gap-4 text-xs">
                    <label
                      htmlFor="water-temp-slider"
                      className="font-medium text-neutral-600 whitespace-nowrap"
                    >
                      Tuas Air Dingin / Panas
                    </label>
                    <span
                      className="font-mono tabular-nums font-semibold whitespace-nowrap"
                      style={{ color: thermal.indicatorHex }}
                    >
                      {thermal.tempC}°C · {thermal.label}
                    </span>
                  </div>
                  <input
                    id="water-temp-slider"
                    type="range"
                    min={MIN_TEMP_C}
                    max={MAX_TEMP_C}
                    value={config.waterTempC}
                    onChange={(e) => onUpdateConfig({ waterTempC: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ waterTempC: 20, sensorActive: true })}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      thermal.label === 'Dingin'
                        ? 'bg-blue-50 border-blue-400 text-blue-900'
                        : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    Dingin
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ waterTempC: 34, sensorActive: true })}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      thermal.label === 'Hangat'
                        ? 'bg-amber-50 border-amber-400 text-amber-900'
                        : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    Hangat
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ waterTempC: 46, sensorActive: true })}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      thermal.label === 'Panas'
                        ? 'bg-red-50 border-red-400 text-red-900'
                        : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    Panas
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'material' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Countertop material */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-500">Permukaan Meja</span>
                <div className="flex flex-wrap gap-1.5">
                  {COUNTERTOP_FINISH_OPTIONS.map((opt) => {
                    const active = config.countertopFinish === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateConfig({ countertopFinish: opt.id })}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-neutral-900 border-neutral-900 text-white'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                          aria-hidden="true"
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Basin shape */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-500">Bentuk 4 Wastafel</span>
                <div className="flex flex-wrap gap-1.5">
                  {BASIN_STYLE_OPTIONS.map((opt) => {
                    const active = config.basinStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateConfig({ basinStyle: opt.id })}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-neutral-900 border-neutral-900 text-white'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Faucet finish */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-500">Finishing Kran Sensor</span>
                <div className="flex flex-wrap gap-1.5">
                  {FAUCET_FINISH_OPTIONS.map((opt) => {
                    const active = config.faucetFinish === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateConfig({ faucetFinish: opt.id })}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-neutral-900 border-neutral-900 text-white'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                          aria-hidden="true"
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mirror frame */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-500">Bingkai Cermin</span>
                <div className="flex flex-wrap gap-1.5">
                  {MIRROR_STYLE_OPTIONS.map((opt) => {
                    const active = config.mirrorStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateConfig({ mirrorStyle: opt.id })}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-neutral-900 border-neutral-900 text-white'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Unified GLB Export Info & Trigger */}
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-700">
                  <span className="font-semibold text-neutral-950">
                    1 File GLB Terpadu (glTF 2.0 Binary)
                  </span>
                  <span aria-hidden="true" className="text-neutral-400">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-neutral-600">
                    {metrics
                      ? `${metrics.meshCount} mesh / ${metrics.triangleCount.toLocaleString('id-ID')} segitiga`
                      : 'Memuat geometri...'}
                  </span>
                </div>
                <p className="text-xs text-neutral-500">
                  Berisi 1 meja 3-bay (marmer hitam, slate-navy &amp; walnut) + 4 wastafel keramik +
                  4 kran sensor IR panas/dingin + plumbing bawah meja + 1 cermin kuningan LED atas.
                </p>
                {lastExport && (
                  <p className="text-xs font-medium text-emerald-800 font-mono tabular-nums">
                    Berhasil diekspor: {lastExport.filename} ({formatBytes(lastExport.byteLength)})
                  </p>
                )}
                {exportError && <p className="text-xs font-medium text-red-700">{exportError}</p>}
              </div>

              {/* Action buttons: Reference Mockup Compare + Download GLB */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Unggah gambar mockup referensi"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadMockup(file);
                    e.target.value = '';
                  }}
                />

                {!mockupUrl ? (
                  <button
                    type="button"
                    onClick={onToggleAttachedMockup}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-white border border-neutral-300 text-neutral-800 hover:bg-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bandingkan Mockup</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white border border-neutral-300">
                    <label
                      htmlFor="mockup-opacity-slider"
                      className="text-xs text-neutral-600 whitespace-nowrap"
                    >
                      Opasitas
                    </label>
                    <input
                      id="mockup-opacity-slider"
                      type="range"
                      min={15}
                      max={95}
                      value={Math.round(mockupOpacity * 100)}
                      onChange={(e) => onMockupOpacityChange(Number(e.target.value) / 100)}
                      className="studio-slider w-16"
                    />
                    <button
                      type="button"
                      onClick={onClearMockup}
                      aria-label="Hapus gambar mockup referensi"
                      className="p-1 text-neutral-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onSelectCamera('hero')}
                  aria-label="Reset sudut kamera"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  disabled={exporting}
                  onClick={onExportGlb}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{exporting ? 'Mengekspor GLB...' : 'Unduh File .GLB'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
