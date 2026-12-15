import React from 'react';
import { Keyboard, Mouse } from 'lucide-react';
import {
  ActiveLinkFlow,
  AiScenarioResponse,
  DeviceId,
  ExtensionId,
  ExtensionState,
  NetworkImpairment,
  PhoneStatus,
  PstnLineState,
  SipLogEntry,
} from '../types/telephony';
import { IpPhone3D } from './IpPhone3D';
import { PabxHardwareBox } from './PabxHardwareBox';
import { SwitchingMonitor } from './SwitchingMonitor';

interface IsometricWorkstationProps {
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  impairment: NetworkImpairment;
  mosScore: number;
  isNetworkDegraded: boolean;
  activeFlows: ActiveLinkFlow[];
  anyActiveCall: boolean;
  aiSyncActive: boolean;
  sipLogs: SipLogEntry[];
  selectedPhone: ExtensionId;
  activeScenarioTitle: string | null;
  scenarioRunning: boolean;
  scenarioStepIndex: number;
  scenarioTotalSteps: number;
  activeStepNote: string | null;
  onRunScenario: (scenario: AiScenarioResponse) => void;
  onStopScenario: () => void;
  onSelectPhone: (id: ExtensionId) => void;
  onInspectDevice: (id: DeviceId) => void;
  onOpenPabxModal: () => void;
  onOpenMonitorZoom: () => void;
  onToggleHandset: (id: ExtensionId) => void;
  onPressDigit: (id: ExtensionId, digit: string) => void;
  onClearDigit: (id: ExtensionId) => void;
  onCall: (id: ExtensionId) => void;
  onAnswer: (id: ExtensionId) => void;
  onHangup: (id: ExtensionId) => void;
  onToggleHold: (id: ExtensionId) => void;
  onToggleTransfer: (id: ExtensionId) => void;
  onCompleteTransfer: (id: ExtensionId, target: ExtensionId) => void;
  onCycleForward: (id: ExtensionId) => void;
  onToggleBusy: (id: ExtensionId) => void;
  onTriggerPstn: () => void;
  onPressIvr: (digit: '1' | '2' | '3') => void;
  onHangupPstn: () => void;
  onAiLoadingChange?: (loading: boolean) => void;
}

export const IsometricWorkstation: React.FC<IsometricWorkstationProps> = ({
  extensions,
  pstn,
  impairment,
  mosScore,
  isNetworkDegraded,
  activeFlows,
  anyActiveCall,
  aiSyncActive,
  sipLogs,
  selectedPhone,
  activeScenarioTitle,
  scenarioRunning,
  scenarioStepIndex,
  scenarioTotalSteps,
  activeStepNote,
  onRunScenario,
  onStopScenario,
  onSelectPhone,
  onInspectDevice,
  onOpenPabxModal,
  onOpenMonitorZoom,
  onToggleHandset,
  onPressDigit,
  onClearDigit,
  onCall,
  onAnswer,
  onHangup,
  onToggleHold,
  onToggleTransfer,
  onCompleteTransfer,
  onCycleForward,
  onToggleBusy,
  onTriggerPstn,
  onPressIvr,
  onHangupPstn,
  onAiLoadingChange,
}) => {
  const isExtActive = (id: ExtensionId) =>
    extensions[id].status !== PhoneStatus.IDLE || extensions[id].isBusyDnd;

  // Kuning = SIP Signaling/Ringing, Hijau = RTP Voice Stream, Oranye = Hold, Merah = Busy/Packet Loss
  const cableStroke = (id: ExtensionId) => {
    const ext = extensions[id];
    if (ext.status === PhoneStatus.CONNECTED) {
      return isNetworkDegraded ? '#EF4444' : '#22C55E';
    }
    if (ext.status === PhoneStatus.ON_HOLD) return '#F97316';
    if (ext.status === PhoneStatus.BUSY || ext.isBusyDnd) return '#EF4444';
    if (
      ext.status === PhoneStatus.RINGING_IN ||
      ext.status === PhoneStatus.RINGING_OUT ||
      ext.status === PhoneStatus.DIALING ||
      ext.status === PhoneStatus.OFF_HOOK
    ) {
      return '#FACC15';
    }
    return '#475569';
  };

  const monitorCableColor = anyActiveCall
    ? isNetworkDegraded
      ? '#EF4444'
      : Object.values(extensions).some((e) => e.status === PhoneStatus.CONNECTED)
      ? '#22C55E'
      : Object.values(extensions).some((e) => e.status === PhoneStatus.ON_HOLD)
      ? '#F97316'
      : '#FACC15'
    : '#38BDF8';

  const cycleNextPhone = () => {
    const order: ExtensionId[] = ['101', '102', '103'];
    const next = order[(order.indexOf(selectedPhone) + 1) % order.length];
    onSelectPhone(next);
  };

  return (
    <div className="relative w-full overflow-hidden">
      {/* Subtle Telecom Lab Room Backdrop Behind Desk */}
      <div
        className="relative pt-4 pb-2 px-3 sm:px-6"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(56, 189, 248, 0.14) 0%, rgba(15, 23, 42, 0.4) 55%, #0B111E 100%)',
        }}
      >
        {/* Subtle Lab Rack & Oscilloscope Silhouettes in Background */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-20 hidden lg:flex justify-between px-10"
          aria-hidden="true"
        >
          <div className="w-36 h-48 border border-slate-700/60 rounded-lg bg-slate-900/40 p-2 space-y-2 mt-6">
            <div className="h-3 rounded bg-slate-700/60" />
            <div className="h-3 rounded bg-slate-700/60" />
            <div className="h-16 rounded border border-slate-700/60 bg-slate-950/60" />
            <div className="h-3 rounded bg-slate-700/60" />
          </div>
          <div className="w-32 h-56 border border-slate-700/60 rounded-lg bg-slate-900/40 p-2 space-y-2 mt-2">
            <div className="h-4 rounded bg-slate-700/60" />
            <div className="h-4 rounded bg-slate-700/60" />
            <div className="h-4 rounded bg-slate-700/60" />
            <div className="h-4 rounded bg-slate-700/60" />
            <div className="h-4 rounded bg-slate-700/60" />
          </div>
        </div>

        {/* 1. MONITOR KOMPUTER UTAMA (Tengah Atas) */}
        <div className="relative z-10 max-w-[1060px] mx-auto">
          <SwitchingMonitor
            extensions={extensions}
            pstn={pstn}
            impairment={impairment}
            mosScore={mosScore}
            isNetworkDegraded={isNetworkDegraded}
            activeFlows={activeFlows}
            sipLogs={sipLogs}
            activeScenarioTitle={activeScenarioTitle}
            scenarioRunning={scenarioRunning}
            scenarioStepIndex={scenarioStepIndex}
            scenarioTotalSteps={scenarioTotalSteps}
            activeStepNote={activeStepNote}
            onRunScenario={onRunScenario}
            onStopScenario={onStopScenario}
            onOpenZoom={onOpenMonitorZoom}
            onOpenPabxConfig={onOpenPabxModal}
            onInspect={() => onInspectDevice('monitor')}
            onTriggerPstn={onTriggerPstn}
            onPressIvr={onPressIvr}
            onHangupPstn={onHangupPstn}
            onSelectPhone={onSelectPhone}
            onAiLoadingChange={onAiLoadingChange}
          />
        </div>
      </div>

      {/* Physical Studio Workbench Desk Surface */}
      <div
        className="relative border-t border-amber-900/40 px-3 sm:px-6 pt-3 pb-5"
        style={{
          background:
            'linear-gradient(180deg, #2A2019 0%, #1F1813 48%, #15100D 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255, 225, 195, 0.08)',
        }}
      >
        <div className="max-w-[1520px] mx-auto">
          {/* SVG Patch Cables Layer Routing From PABX (Col 3) to Monitor & All 3 IP Phones */}
          <div className="relative z-0 -mt-2 mb-1 hidden xl:block pointer-events-none" aria-hidden="true">
            <svg viewBox="0 0 1200 54" className="w-full h-12 overflow-visible">
              {/* Cable: Monitor (center 600,0) -> PABX Core (750,52) */}
              <path
                d="M 600 0 C 600 26, 750 18, 750 52"
                fill="none"
                stroke={monitorCableColor}
                strokeWidth={anyActiveCall ? '3.5' : '2.5'}
                className={anyActiveCall ? 'animate-signal-flow' : ''}
              />
              {/* Cable: Ext 101 (150,52) -> PABX Core (715,52) */}
              <path
                d="M 150 52 C 180 18, 680 18, 715 52"
                fill="none"
                stroke={cableStroke('101')}
                strokeWidth={isExtActive('101') ? '3.8' : '2.5'}
                className={isExtActive('101') ? 'animate-signal-flow' : ''}
              />
              {/* Cable: Ext 102 (450,52) -> PABX Core (735,52) */}
              <path
                d="M 450 52 C 480 26, 700 26, 735 52"
                fill="none"
                stroke={cableStroke('102')}
                strokeWidth={isExtActive('102') ? '3.8' : '2.5'}
                className={isExtActive('102') ? 'animate-signal-flow' : ''}
              />
              {/* Cable: PABX Core (785,52) -> Ext 103 (1050,52) */}
              <path
                d="M 785 52 C 820 24, 1015 24, 1050 52"
                fill="none"
                stroke={cableStroke('103')}
                strokeWidth={isExtActive('103') ? '3.8' : '2.5'}
                className={isExtActive('103') ? 'animate-signal-flow' : ''}
              />
            </svg>
          </div>

          {/* Foreground 4-Unit Hardware Row Across the Desk */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-end">
            {/* Ext 101 — Kiri */}
            <IpPhone3D
              phone={extensions['101']}
              isSelected={selectedPhone === '101'}
              onSelect={onSelectPhone}
              onInspect={(id) => onInspectDevice(id)}
              onToggleHandset={onToggleHandset}
              onPressDigit={onPressDigit}
              onClearDigit={onClearDigit}
              onCall={onCall}
              onAnswer={onAnswer}
              onHangup={onHangup}
              onToggleHold={onToggleHold}
              onToggleTransfer={onToggleTransfer}
              onCompleteTransfer={onCompleteTransfer}
              onCycleForward={onCycleForward}
              onToggleBusy={onToggleBusy}
            />

            {/* Ext 102 — Tengah Kiri */}
            <IpPhone3D
              phone={extensions['102']}
              isSelected={selectedPhone === '102'}
              onSelect={onSelectPhone}
              onInspect={(id) => onInspectDevice(id)}
              onToggleHandset={onToggleHandset}
              onPressDigit={onPressDigit}
              onClearDigit={onClearDigit}
              onCall={onCall}
              onAnswer={onAnswer}
              onHangup={onHangup}
              onToggleHold={onToggleHold}
              onToggleTransfer={onToggleTransfer}
              onCompleteTransfer={onCompleteTransfer}
              onCycleForward={onCycleForward}
              onToggleBusy={onToggleBusy}
            />

            {/* PABX Central Core Switch — Tengah Kanan / Bawah */}
            <div className="flex flex-col gap-2">
              <PabxHardwareBox
                extensions={extensions}
                pstn={pstn}
                anyActiveCall={anyActiveCall}
                aiSyncActive={aiSyncActive}
                isNetworkDegraded={isNetworkDegraded}
                onOpenPabxModal={onOpenPabxModal}
                onInspect={() => onInspectDevice('pabx')}
              />

              {/* Compact Cable Legend Card under PABX */}
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 px-3 py-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-mono">
                <span className="text-yellow-300">● SIP Signaling</span>
                <span className="text-green-400">● RTP Voice</span>
                <span className="text-orange-400">● Hold</span>
                <span className="text-red-400">● Busy / Loss</span>
              </div>
            </div>

            {/* Ext 103 — Kanan */}
            <IpPhone3D
              phone={extensions['103']}
              isSelected={selectedPhone === '103'}
              onSelect={onSelectPhone}
              onInspect={(id) => onInspectDevice(id)}
              onToggleHandset={onToggleHandset}
              onPressDigit={onPressDigit}
              onClearDigit={onClearDigit}
              onCall={onCall}
              onAnswer={onAnswer}
              onHangup={onHangup}
              onToggleHold={onToggleHold}
              onToggleTransfer={onToggleTransfer}
              onCompleteTransfer={onCompleteTransfer}
              onCycleForward={onCycleForward}
              onToggleBusy={onToggleBusy}
            />
          </div>

          {/* Foreground Desk Mat + Interactive Virtual Keyboard & Mouse */}
          <div className="mt-5 max-w-3xl mx-auto rounded-2xl bg-[#0F141E] border border-slate-800 px-4 py-3 shadow-[0_14px_30px_rgba(0,0,0,0.75)] flex flex-wrap items-center justify-between gap-4">
            {/* Interactive Lab Keyboard */}
            <div className="flex-1 min-w-[260px] flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Keyboard Lab → Target: Ext {selectedPhone}</span>
                </span>
                <span>Klik tombol atau ketik langsung</span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*', '#'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onPressDigit(selectedPhone, k)}
                    className="w-7 h-7 rounded bg-[#1B2230] hover:bg-[#273145] active:translate-y-px border border-slate-700 text-slate-100 font-mono text-xs font-bold cursor-pointer"
                  >
                    {k}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onCall(selectedPhone)}
                  className="px-2.5 h-7 rounded bg-green-700 hover:bg-green-600 border border-green-500/50 text-white font-mono text-[10px] font-bold cursor-pointer ml-1"
                >
                  Enter / Call
                </button>
                <button
                  type="button"
                  onClick={() => onHangup(selectedPhone)}
                  className="px-2.5 h-7 rounded bg-red-700/80 hover:bg-red-600 border border-red-500/50 text-white font-mono text-[10px] font-bold cursor-pointer"
                >
                  Esc / End
                </button>
              </div>
            </div>

            {/* Interactive Lab Mouse */}
            <button
              type="button"
              onClick={cycleNextPhone}
              title="Klik Mouse untuk berpindah fokus antar Ext 101 / 102 / 103"
              className="group flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#161C28] hover:bg-[#1E2636] border border-slate-700 cursor-pointer transition-colors shrink-0"
            >
              <Mouse className="w-5 h-5 text-cyan-400 group-hover:scale-105 transition-transform" />
              <div className="text-left">
                <div className="font-mono text-[10px] font-bold text-slate-200">Lab Mouse</div>
                <div className="font-mono text-[9px] text-slate-400">Klik: Ganti Ext Aktif</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
