import React from 'react';
import { Cpu, Info, Server } from 'lucide-react';
import { ExtensionId, ExtensionState, PhoneStatus, PstnLineState } from '../types/telephony';

interface PabxHardwareBoxProps {
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  anyActiveCall: boolean;
  aiSyncActive: boolean;
  isNetworkDegraded: boolean;
  onOpenPabxModal: () => void;
  onInspect: () => void;
}

interface LedProps {
  label: string;
  active: boolean;
  color: 'green' | 'yellow' | 'orange' | 'red' | 'cyan';
  pulse?: boolean;
}

const HardwareLed: React.FC<LedProps> = ({ label, active, color, pulse }) => {
  const colorMap: Record<LedProps['color'], string> = {
    green: active ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.95)]' : 'bg-slate-700',
    yellow: active ? 'bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.95)]' : 'bg-slate-700',
    orange: active ? 'bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.95)]' : 'bg-slate-700',
    red: active ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)]' : 'bg-slate-700',
    cyan: active ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)]' : 'bg-slate-700',
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className={`w-2.5 h-2.5 rounded-full transition-all ${colorMap[color]} ${
          active && pulse ? 'animate-pulse' : ''
        }`}
      />
      <span className="font-mono text-[9px] font-semibold tracking-tight text-slate-300 whitespace-nowrap">
        {label}
      </span>
    </div>
  );
};

export const PabxHardwareBox: React.FC<PabxHardwareBoxProps> = ({
  extensions,
  pstn,
  anyActiveCall,
  aiSyncActive,
  isNetworkDegraded,
  onOpenPabxModal,
  onInspect,
}) => {
  const sipSignaling = Object.values(extensions).some(
    (e) =>
      e.status === PhoneStatus.OFF_HOOK ||
      e.status === PhoneStatus.DIALING ||
      e.status === PhoneStatus.RINGING_IN ||
      e.status === PhoneStatus.RINGING_OUT
  );
  const voiceActive = Object.values(extensions).some((e) => e.status === PhoneStatus.CONNECTED);
  const holdActive = Object.values(extensions).some((e) => e.status === PhoneStatus.ON_HOLD);
  const fxsActiveCount = Object.values(extensions).filter(
    (e) => e.handsetLifted || e.status === PhoneStatus.RINGING_IN
  ).length;
  const pstnActive = pstn.status !== 'IDLE';

  const physicalPorts = [
    { label: 'FXS 1 (101)', active: extensions['101'].status !== PhoneStatus.IDLE },
    { label: 'FXS 2 (102)', active: extensions['102'].status !== PhoneStatus.IDLE },
    { label: 'FXS 3 (103)', active: extensions['103'].status !== PhoneStatus.IDLE },
    { label: 'FXO / PSTN', active: pstnActive },
    { label: 'SIP TRUNK', active: true },
    { label: 'LAN / AI', active: true },
  ];

  return (
    <div
      onClick={onOpenPabxModal}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenPabxModal();
        }
      }}
      title="Klik untuk membuka Inspeksi Internal PABX Core"
      className="group relative w-full text-left rounded-xl border border-slate-700/90 hover:border-cyan-400/75 p-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      style={{
        background: 'linear-gradient(160deg, #1F293D 0%, #111827 70%, #0D121F 100%)',
        boxShadow: '0 20px 35px -15px rgba(0, 0, 0, 0.9)',
      }}
    >
      {/* Top Unit Header */}
      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-700/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
            <Server className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-bold text-slate-100 truncate">
              Unit PABX Central Core Switch
            </div>
            <div className="font-mono text-[10px] text-cyan-300/90 truncate">
              Klik unit untuk Inspeksi Internal PABX Core · {fxsActiveCount}/3 Kanal Aktif
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] text-slate-300 bg-slate-900/90 border border-slate-700 px-2 py-1 rounded">
            <Cpu className="w-3 h-3 text-cyan-400" />
            Matrix Ready
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect();
            }}
            title="Info / Inspect Unit PABX"
            aria-label="Info / Inspect Unit PABX"
            className="p-1.5 rounded bg-slate-800 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-200 cursor-pointer transition-colors"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Real-time Hardware LED Indicators */}
      <div className="my-2.5 grid grid-cols-6 gap-2 rounded-lg bg-[#0A0F1A] border border-slate-800 px-3 py-2">
        <HardwareLed label="Power" active={true} color="green" />
        <HardwareLed
          label="SIP Trunk"
          active={true}
          color={sipSignaling ? 'yellow' : 'cyan'}
          pulse={sipSignaling}
        />
        <HardwareLed label="PSTN FXO" active={pstnActive} color="yellow" pulse={pstnActive} />
        <HardwareLed label="FXS Ports" active={fxsActiveCount > 0} color="green" />
        <HardwareLed
          label="Active Call"
          active={anyActiveCall}
          color={
            isNetworkDegraded
              ? 'red'
              : holdActive
              ? 'orange'
              : voiceActive
              ? 'green'
              : 'yellow'
          }
          pulse={anyActiveCall}
        />
        <HardwareLed label="AI Sync" active={true} color="cyan" pulse={aiSyncActive} />
      </div>

      {/* Physical RJ-45 / FXS / FXO / LAN Ports */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {physicalPorts.map((port) => (
          <div
            key={port.label}
            className="flex flex-col items-center rounded-md bg-[#080C15] border border-slate-800 p-1.5"
          >
            <div
              className={`w-6 h-4 rounded-sm border flex items-end justify-center pb-0.5 ${
                port.active
                  ? 'border-cyan-400/80 bg-slate-900'
                  : 'border-slate-700 bg-slate-950'
              }`}
            >
              <div className="w-3 h-1 bg-amber-400/80 rounded-t-[1px]" />
            </div>
            <span className="mt-1 font-mono text-[8px] text-slate-300 whitespace-nowrap">
              {port.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
