import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Info,
  Maximize2,
  PhoneIncoming,
  Play,
  Send,
  Sliders,
  Square,
  Terminal,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../data/presets';
import {
  ActiveLinkFlow,
  AiScenarioResponse,
  ExtensionId,
  ExtensionState,
  NetworkImpairment,
  PhoneStatus,
  PstnLineState,
  SipLogEntry,
} from '../types/telephony';

interface SwitchingMonitorProps {
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  impairment: NetworkImpairment;
  mosScore: number;
  isNetworkDegraded: boolean;
  activeFlows: ActiveLinkFlow[];
  sipLogs: SipLogEntry[];
  activeScenarioTitle: string | null;
  scenarioRunning: boolean;
  scenarioStepIndex: number;
  scenarioTotalSteps: number;
  activeStepNote: string | null;
  onRunScenario: (scenario: AiScenarioResponse) => void;
  onStopScenario: () => void;
  onOpenZoom: () => void;
  onOpenPabxConfig: () => void;
  onInspect: () => void;
  onTriggerPstn: () => void;
  onPressIvr: (digit: '1' | '2' | '3') => void;
  onHangupPstn: () => void;
  onSelectPhone: (id: ExtensionId) => void;
  onAiLoadingChange?: (loading: boolean) => void;
}

const NODE_COORDS: Record<'PSTN' | 'PABX' | 'IVR' | ExtensionId, { x: number; y: number }> = {
  PSTN: { x: 86, y: 92 },
  PABX: { x: 256, y: 92 },
  IVR: { x: 422, y: 92 },
  '101': { x: 612, y: 34 },
  '102': { x: 612, y: 92 },
  '103': { x: 612, y: 150 },
};

const EQUALIZER_HEIGHTS = [32, 58, 82, 46, 94, 68, 86, 52, 74, 40, 62, 34];

export const SwitchingMonitor: React.FC<SwitchingMonitorProps> = ({
  extensions,
  pstn,
  impairment,
  mosScore,
  isNetworkDegraded,
  activeFlows,
  sipLogs,
  activeScenarioTitle,
  scenarioRunning,
  scenarioStepIndex,
  scenarioTotalSteps,
  activeStepNote,
  onRunScenario,
  onStopScenario,
  onOpenZoom,
  onOpenPabxConfig,
  onInspect,
  onTriggerPstn,
  onPressIvr,
  onHangupPstn,
  onSelectPhone,
  onAiLoadingChange,
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const anyConnected = Object.values(extensions).some((e) => e.status === PhoneStatus.CONNECTED);
  const anyRinging = Object.values(extensions).some(
    (e) => e.status === PhoneStatus.RINGING_IN || e.status === PhoneStatus.RINGING_OUT
  );
  const anyHold = Object.values(extensions).some((e) => e.status === PhoneStatus.ON_HOLD);

  const handleSubmitAiPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || aiLoading) return;

    setAiLoading(true);
    onAiLoadingChange?.(true);
    setAiError(null);

    try {
      const response = await fetch('/api/ai/scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          currentState: {
            pstnStatus: pstn.status,
            impairment,
            extensions: Object.values(extensions).map((ext) => ({
              id: ext.id,
              role: ext.role,
              status: ext.status,
              isBusyDnd: ext.isBusyDnd,
              forwardOnBusyTo: ext.forwardOnBusyTo,
            })),
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Gagal memproses skenario AI.');
      }

      if (Array.isArray(data?.steps) && data.steps.length > 0) {
        onRunScenario(data as AiScenarioResponse);
        setPromptInput('');
      } else {
        setAiError('AI tidak mengembalikan langkah skenario.');
      }
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Gagal terhubung ke AI.');
    } finally {
      setAiLoading(false);
      onAiLoadingChange?.(false);
    }
  };

  // Build animated flow lines inside the monitor topology
  const flowPaths: { id: string; d: string; color: string; fast: boolean }[] = [];

  activeFlows.forEach((flow) => {
    const color =
      flow.kind === 'degraded'
        ? '#EF4444'
        : flow.kind === 'voice'
        ? '#22C55E'
        : flow.kind === 'hold'
        ? '#F97316'
        : '#FACC15';
    const fast = flow.kind === 'voice' || flow.kind === 'degraded';

    if (flow.from === 'PSTN' && flow.to === 'IVR') {
      flowPaths.push({
        id: flow.id,
        d: `M ${NODE_COORDS.PSTN.x} ${NODE_COORDS.PSTN.y} L ${NODE_COORDS.PABX.x} ${NODE_COORDS.PABX.y} L ${NODE_COORDS.IVR.x} ${NODE_COORDS.IVR.y}`,
        color,
        fast: false,
      });
    } else if (flow.from === 'PSTN' && (flow.to === '101' || flow.to === '102' || flow.to === '103')) {
      const dst = NODE_COORDS[flow.to];
      flowPaths.push({
        id: flow.id,
        d: `M ${NODE_COORDS.PSTN.x} ${NODE_COORDS.PSTN.y} L ${NODE_COORDS.PABX.x} ${NODE_COORDS.PABX.y} L ${NODE_COORDS.IVR.x} ${NODE_COORDS.IVR.y} C 495 92, 520 ${dst.y}, ${dst.x} ${dst.y}`,
        color,
        fast,
      });
    } else if (
      (flow.from === '101' || flow.from === '102' || flow.from === '103') &&
      (flow.to === '101' || flow.to === '102' || flow.to === '103')
    ) {
      const src = NODE_COORDS[flow.from];
      const dst = NODE_COORDS[flow.to];
      flowPaths.push({
        id: flow.id,
        d: `M ${src.x} ${src.y} C 500 ${src.y}, 460 ${NODE_COORDS.PABX.y}, ${NODE_COORDS.PABX.x} ${NODE_COORDS.PABX.y} C 460 ${NODE_COORDS.PABX.y}, 500 ${dst.y}, ${dst.x} ${dst.y}`,
        color,
        fast,
      });
    }
  });

  return (
    <div className="relative flex flex-col items-center">
      {/* Widescreen Lab Monitor Bezel */}
      <div className="w-full rounded-2xl border-2 border-slate-700/90 bg-[#080E19] p-3 shadow-[0_30px_65px_-15px_rgba(0,0,0,0.95)]">
        {/* Monitor Title & Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-800">
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-white truncate">
              AI-POWERED PABX SIMULATOR &amp; TELEPHONY TRAINER
            </div>
            <div className="text-[11px] text-cyan-300/90 truncate">
              Created by: Orhyzae Alifah Tamsur · Telecommunication &amp; AI Systems Lab
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPabxConfig}
              className="px-2.5 py-1 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Sliders className="w-3 h-3 text-cyan-400" />
              <span>Dial Plan / QoS</span>
            </button>
            <button
              type="button"
              onClick={onOpenZoom}
              className="px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Perbesar layar monitor (Zoom / Focus Mode)"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Zoom Monitor</span>
            </button>
            <button
              type="button"
              onClick={onInspect}
              title="Info / Inspect Monitor"
              aria-label="Info / Inspect Monitor"
              className="p-1.5 rounded-md bg-slate-800 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-200 cursor-pointer transition-colors"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Upper Screen: Live Switching Matrix Diagram */}
        <div className="rounded-xl bg-[#050A13] border border-slate-800/90 overflow-hidden">
          <svg
            viewBox="0 0 700 184"
            className="w-full h-40 sm:h-44 select-none"
            aria-label="PABX Switching Matrix Topology"
          >
            <defs>
              <pattern id="mon-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.05)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="700" height="184" fill="url(#mon-grid)" />

            {/* Baseline topology paths */}
            <line x1={86} y1={92} x2={256} y2={92} stroke="#1E293B" strokeWidth="2.5" />
            <line x1={256} y1={92} x2={422} y2={92} stroke="#1E293B" strokeWidth="2.5" />
            <path d="M 422 92 C 495 92, 520 34, 612 34" fill="none" stroke="#1E293B" strokeWidth="2.5" />
            <line x1={422} y1={92} x2={612} y2={92} stroke="#1E293B" strokeWidth="2.5" />
            <path d="M 422 92 C 495 92, 520 150, 612 150" fill="none" stroke="#1E293B" strokeWidth="2.5" />

            {/* Active animated flow paths */}
            {flowPaths.map((fp) => (
              <g key={fp.id}>
                <path d={fp.d} fill="none" stroke={fp.color} strokeOpacity="0.24" strokeWidth="7" strokeLinecap="round" />
                <path
                  d={fp.d}
                  fill="none"
                  stroke={fp.color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  className={fp.fast ? 'animate-signal-fast' : 'animate-signal-flow'}
                />
              </g>
            ))}

            {/* Node 1: PSTN / Trunk (Clickable) */}
            <g className="cursor-pointer" onClick={onTriggerPstn}>
              <rect
                x="22"
                y="62"
                width="128"
                height="60"
                rx="10"
                fill={pstn.status !== 'IDLE' ? '#271A0C' : '#0D1729'}
                stroke={pstn.status !== 'IDLE' ? '#FACC15' : '#334155'}
                strokeWidth="1.5"
              />
              <text x="86" y="88" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">
                PSTN / Trunk
              </text>
              <text x="86" y="106" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono">
                {pstn.status !== 'IDLE' ? pstn.status : 'Klik: Masuk PSTN'}
              </text>
            </g>

            {/* Node 2: PABX Switching Matrix (Clickable -> opens PABX Core modal) */}
            <g className="cursor-pointer" onClick={onOpenPabxConfig}>
              <rect
                x="188"
                y="56"
                width="136"
                height="72"
                rx="12"
                fill="#0B1F2E"
                stroke={anyConnected ? '#22C55E' : anyRinging ? '#FACC15' : anyHold ? '#F97316' : '#22D3EE'}
                strokeWidth="2"
              />
              <text x="256" y="86" textAnchor="middle" fill="#67E8F9" fontSize="11.5" fontWeight="800" fontFamily="JetBrains Mono">
                PABX Switching
              </text>
              <text x="256" y="102" textAnchor="middle" fill="#CBD5E1" fontSize="10" fontFamily="JetBrains Mono">
                Matrix Core
              </text>
              <text x="256" y="118" textAnchor="middle" fill={isNetworkDegraded ? '#EF4444' : '#22C55E'} fontSize="9" fontFamily="JetBrains Mono">
                {flowPaths.length > 0 ? `${flowPaths.length} Jalur Aktif` : 'Siap Switching'}
              </text>
            </g>

            {/* Node 3: IVR Node */}
            <g className="cursor-pointer" onClick={onTriggerPstn}>
              <rect
                x="362"
                y="62"
                width="120"
                height="60"
                rx="10"
                fill={pstn.status === 'IVR_MENU' ? '#082F49' : '#0D1729'}
                stroke={pstn.status === 'IVR_MENU' ? '#FACC15' : '#334155'}
                strokeWidth="1.5"
              />
              <text x="422" y="88" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">
                IVR Node
              </text>
              <text x="422" y="106" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono">
                {pstn.status === 'IVR_MENU' ? 'Menu 1/2/3 Aktif' : 'Auto-Attendant'}
              </text>
            </g>

            {/* Nodes 4..6: Ext 101, 102, 103 */}
            {(['101', '102', '103'] as ExtensionId[]).map((extId) => {
              const ext = extensions[extId];
              const coord = NODE_COORDS[extId];
              const stroke =
                ext.status === PhoneStatus.CONNECTED
                  ? isNetworkDegraded
                    ? '#EF4444'
                    : '#22C55E'
                  : ext.status === PhoneStatus.ON_HOLD
                  ? '#F97316'
                  : ext.status === PhoneStatus.RINGING_IN || ext.status === PhoneStatus.RINGING_OUT
                  ? '#FACC15'
                  : ext.isBusyDnd
                  ? '#EF4444'
                  : '#334155';
              return (
                <g key={extId} className="cursor-pointer" onClick={() => onSelectPhone(extId)}>
                  <rect
                    x={coord.x - 58}
                    y={coord.y - 21}
                    width="128"
                    height="42"
                    rx="8"
                    fill="#0D1729"
                    stroke={stroke}
                    strokeWidth="1.6"
                  />
                  <text
                    x={coord.x + 6}
                    y={coord.y - 3}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono"
                  >
                    Ext {extId} · {ext.status}
                  </text>
                  <text
                    x={coord.x + 6}
                    y={coord.y + 12}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="9"
                    fontFamily="DM Sans"
                  >
                    {ext.role}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Interactive PSTN / IVR Strip when active or idle */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-slate-800/90 bg-slate-950/90 text-xs">
            {pstn.status === 'IDLE' ? (
              <>
                <span className="text-slate-400">
                  Klik perangkat di meja atau node diagram di atas untuk simulasi langsung.
                </span>
                <button
                  type="button"
                  onClick={onTriggerPstn}
                  className="px-2.5 py-1 rounded bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/50 text-yellow-200 font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneIncoming className="w-3.5 h-3.5" />
                  Simulasi PSTN Masuk → IVR
                </button>
              </>
            ) : pstn.status === 'IVR_MENU' ? (
              <>
                <span className="text-yellow-200 font-medium">
                  IVR Menu Aktif — Pilih tujuan DTMF:
                </span>
                <div className="flex items-center gap-1.5">
                  {(['1', '2', '3'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onPressIvr(d)}
                      className="px-2.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 text-cyan-100 font-mono text-xs font-bold cursor-pointer"
                    >
                      Tekan {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onHangupPstn}
                    className="px-2.5 py-0.5 rounded bg-red-500/20 hover:bg-red-500/35 border border-red-500/50 text-red-200 font-mono text-[11px] cursor-pointer"
                  >
                    Tutup PSTN
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="font-mono text-green-300">
                  PSTN {pstn.callerNumber} → Ext {pstn.routedExtension} ({pstn.status})
                </span>
                <button
                  type="button"
                  onClick={onHangupPstn}
                  className="px-2.5 py-0.5 rounded bg-red-500/20 hover:bg-red-500/35 border border-red-500/50 text-red-200 font-mono text-[11px] cursor-pointer"
                >
                  Putus PSTN
                </button>
              </>
            )}
          </div>
        </div>

        {/* Lower Screen: 3 Integrated Dashboard Panels (AI Terminal | Live SIP Log | Call Status) */}
        <div className="mt-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          {/* Panel 1: AI Scenario Terminal */}
          <div className="lg:col-span-5 rounded-xl bg-[#0A111F] border border-slate-800 p-2.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-slate-100">
                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                <span>AI Scenario Terminal</span>
              </div>
              {scenarioRunning && (
                <button
                  type="button"
                  onClick={onStopScenario}
                  className="px-2 py-0.5 rounded bg-red-600/80 hover:bg-red-500 text-white font-mono text-[10px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-2.5 h-2.5" />
                  Stop ({scenarioStepIndex}/{scenarioTotalSteps})
                </button>
              )}
            </div>

            {/* 4 Quick Scenario Buttons */}
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_SCENARIOS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onRunScenario(preset.scenario)}
                  className="text-left px-2 py-1.5 rounded-lg bg-[#0F1A2E] hover:bg-[#162540] border border-slate-800 hover:border-cyan-500/50 transition-colors cursor-pointer flex items-center justify-between gap-1.5"
                  title={preset.label}
                >
                  <span className="text-[11px] font-medium text-slate-200 truncate">
                    {preset.shortTag === 'Internal SIP'
                      ? 'Internal 101 → 102'
                      : preset.shortTag === 'PSTN + IVR'
                      ? 'PSTN → Menu IVR'
                      : preset.shortTag === 'CFB Routing'
                      ? 'Call Forward Sibuk'
                      : 'Jitter & Packet Loss'}
                  </span>
                  <Play className="w-3 h-3 text-cyan-400 shrink-0" />
                </button>
              ))}
            </div>

            {/* Active Scenario Step Note */}
            {activeScenarioTitle && activeStepNote && (
              <div className="rounded bg-cyan-950/40 border border-cyan-500/30 px-2 py-1 text-[10px] font-mono text-cyan-200 truncate" title={activeStepNote}>
                {activeStepNote}
              </div>
            )}

            {/* AI Prompt Input */}
            <form onSubmit={handleSubmitAiPrompt} className="flex items-center gap-1.5">
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Masukkan perintah skenario AI..."
                className="flex-1 min-w-0 rounded-lg bg-[#060B14] border border-slate-700 focus:border-cyan-500 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiLoading || !promptInput.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Send className="w-3 h-3" />
                <span>{aiLoading ? '...' : 'Run'}</span>
              </button>
            </form>

            {aiError && (
              <div className="text-[10px] text-red-300 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span className="truncate">{aiError}</span>
              </div>
            )}
          </div>

          {/* Panel 2: Live SIP Protocol Log */}
          <div className="lg:col-span-4 rounded-xl bg-[#0A111F] border border-slate-800 p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-slate-100">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Live SIP Protocol Log</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">{sipLogs.length} events</span>
            </div>

            <div className="flex-1 h-28 overflow-y-auto lab-scroll rounded-lg bg-[#050A13] border border-slate-800/90 p-2 space-y-1 font-mono text-[10px]">
              {sipLogs.slice(0, 12).map((log) => (
                <div key={log.id} className="leading-snug">
                  <span className="text-slate-500 mr-1.5">{log.timestamp}</span>
                  <span
                    className={`font-bold mr-1.5 ${
                      log.level === 'success'
                        ? 'text-green-400'
                        : log.level === 'warning'
                        ? 'text-orange-400'
                        : log.level === 'error'
                        ? 'text-red-400'
                        : 'text-yellow-300'
                    }`}
                  >
                    {log.method}
                  </span>
                  <span className="text-slate-300">{log.detail}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Panel 3: Call Status & Audio QoS Equalizer */}
          <div className="lg:col-span-3 rounded-xl bg-[#0A111F] border border-slate-800 p-2.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-slate-100">
                <Activity className="w-3.5 h-3.5 text-green-400" />
                <span>Call Status</span>
              </div>
              <span
                className={`font-mono text-[10px] font-bold ${
                  isNetworkDegraded
                    ? 'text-red-400'
                    : anyConnected
                    ? 'text-green-400'
                    : anyRinging
                    ? 'text-yellow-300'
                    : anyHold
                    ? 'text-orange-400'
                    : 'text-slate-400'
                }`}
              >
                {anyConnected
                  ? 'RTP ACTIVE'
                  : anyRinging
                  ? 'RINGING'
                  : anyHold
                  ? 'ON HOLD'
                  : 'STANDBY'}
              </span>
            </div>

            {/* Spectrum Equalizer Bars */}
            <div className="rounded-lg bg-[#050A13] border border-slate-800 px-2.5 py-2 flex items-end justify-between gap-1 h-14">
              {EQUALIZER_HEIGHTS.map((h, i) => {
                const activeHeight = anyConnected
                  ? `${h}%`
                  : anyRinging
                  ? `${Math.round(h * 0.45)}%`
                  : '14%';
                const barColor = !anyConnected && !anyRinging
                  ? 'bg-slate-700'
                  : isNetworkDegraded
                  ? 'bg-red-500'
                  : i > 8
                  ? 'bg-amber-400'
                  : 'bg-green-400';
                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-t-sm transition-all duration-300 ${barColor} ${
                      anyConnected ? 'animate-pulse' : ''
                    }`}
                    style={{ height: activeHeight }}
                  />
                );
              })}
            </div>

            {/* MOS / Packet Loss / Jitter Telemetry */}
            <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
              <div className="rounded bg-[#050A13] border border-slate-800 py-1 px-1">
                <div className="text-[9px] text-slate-400">MOS</div>
                <div className={`text-xs font-bold ${isNetworkDegraded ? 'text-red-400' : 'text-green-400'}`}>
                  {mosScore.toFixed(1)}
                </div>
              </div>
              <div className="rounded bg-[#050A13] border border-slate-800 py-1 px-1">
                <div className="text-[9px] text-slate-400">LOSS</div>
                <div className={`text-xs font-bold ${impairment.packetLossPct > 0 ? 'text-red-400' : 'text-slate-200'}`}>
                  {impairment.packetLossPct}%
                </div>
              </div>
              <div className="rounded bg-[#050A13] border border-slate-800 py-1 px-1">
                <div className="text-[9px] text-slate-400">JITTER</div>
                <div className={`text-xs font-bold ${impairment.jitterMs >= 30 ? 'text-orange-400' : 'text-cyan-300'}`}>
                  {impairment.jitterMs}ms
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Brushed Aluminum Monitor Stand Neck & Base */}
      <div className="w-16 h-4 bg-gradient-to-b from-slate-600 to-slate-800 border-x border-slate-500/40" />
      <div className="w-40 h-2 rounded-full bg-gradient-to-r from-slate-700 via-slate-600 to-slate-700 border border-slate-500/40 shadow-xl" />
    </div>
  );
};
