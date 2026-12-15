import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Delete,
  Info,
  Pause,
  PhoneForwarded,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
} from 'lucide-react';
import { ExtensionId, ExtensionState, PhoneStatus } from '../types/telephony';

interface IpPhone3DProps {
  phone: ExtensionState;
  isSelected: boolean;
  onSelect: (id: ExtensionId) => void;
  onInspect: (id: ExtensionId) => void;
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
}

const KEYPAD_KEYS: { digit: string; letters: string }[] = [
  { digit: '1', letters: '' },
  { digit: '2', letters: 'ABC' },
  { digit: '3', letters: 'DEF' },
  { digit: '4', letters: 'GHI' },
  { digit: '5', letters: 'JKL' },
  { digit: '6', letters: 'MNO' },
  { digit: '7', letters: 'PQRS' },
  { digit: '8', letters: 'TUV' },
  { digit: '9', letters: 'WXYZ' },
  { digit: '*', letters: '' },
  { digit: '0', letters: '+' },
  { digit: '#', letters: '' },
];

function formatDuration(startedAt: number | null, tick: number): string {
  if (!startedAt) return '00:00';
  const sec = Math.max(0, Math.floor((tick - startedAt) / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const IpPhone3D: React.FC<IpPhone3DProps> = ({
  phone,
  isSelected,
  onSelect,
  onInspect,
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
}) => {
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    if (phone.status !== PhoneStatus.CONNECTED && phone.status !== PhoneStatus.ON_HOLD) return;
    const interval = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [phone.status]);

  const isRingingIn = phone.status === PhoneStatus.RINGING_IN;
  const isRingingOut = phone.status === PhoneStatus.RINGING_OUT;
  const isConnected = phone.status === PhoneStatus.CONNECTED;
  const isOnHold = phone.status === PhoneStatus.ON_HOLD;
  const isBusy = phone.status === PhoneStatus.BUSY || phone.isBusyDnd;

  // Red/Green indicator lamp as requested (plus orange Hold & yellow Signaling)
  const lampColor = isRingingIn
    ? 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.95)] animate-pulse'
    : isConnected
    ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.9)]'
    : isOnHold
    ? 'bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.85)]'
    : isRingingOut || phone.handsetLifted
    ? 'bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.85)]'
    : isBusy
    ? 'bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.85)]'
    : 'bg-slate-600';

  const statusTextColor = isRingingIn
    ? 'text-red-300'
    : isConnected
    ? 'text-green-300'
    : isOnHold
    ? 'text-orange-300'
    : isBusy
    ? 'text-red-300'
    : isRingingOut || phone.handsetLifted
    ? 'text-yellow-300'
    : 'text-cyan-300';

  const otherExtensions = (['101', '102', '103'] as ExtensionId[]).filter(
    (id) => id !== phone.id && id !== phone.remoteParty
  );

  return (
    <div
      onClick={() => onSelect(phone.id)}
      className={`group relative select-none rounded-xl transition-all duration-200 ${
        isSelected
          ? 'ring-2 ring-cyan-400/80 shadow-[0_22px_40px_-14px_rgba(6,182,212,0.35)]'
          : 'ring-1 ring-slate-700/80 shadow-[0_18px_32px_-12px_rgba(0,0,0,0.85)] hover:ring-slate-500'
      }`}
      style={{
        background: 'linear-gradient(155deg, #253047 0%, #161E2E 60%, #101624 100%)',
      }}
    >
      {/* 3D Bottom Base Thickness Bevel */}
      <div className="absolute inset-x-1 -bottom-2 h-2.5 rounded-b-xl bg-[#090D16] border-x border-b border-slate-800/90 -z-10" />

      {/* Top Status Bar & Info/Inspect Button */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-700/70 bg-slate-900/55 rounded-t-xl">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-white">EXT {phone.id}</span>
            <span className="text-[11px] text-slate-400 truncate">{phone.role}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <span className={`w-2.5 h-2.5 rounded-full transition-colors ${lampColor}`} />
            <span className={`font-mono text-[10px] font-semibold ${statusTextColor}`}>
              {phone.status}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect(phone.id);
            }}
            title={`Info / Inspect Ext ${phone.id}`}
            aria-label={`Info / Inspect Ext ${phone.id}`}
            className="p-1 rounded bg-slate-800 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-200 cursor-pointer transition-colors"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main IP Phone Body: Left Handset Cradle + Right LCD & Keypad */}
      <div className="p-3 grid grid-cols-[60px_1fr] gap-2.5 items-stretch">
        {/* Clickable Handset Cradle */}
        <div className="relative flex flex-col items-center justify-between rounded-lg bg-[#0D1320] border border-slate-800 p-1.5">
          <div className="w-4 h-1.5 rounded-sm bg-slate-700 mt-1" />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleHandset(phone.id);
            }}
            title={
              isRingingIn
                ? 'Klik gagang untuk menjawab panggilan'
                : phone.handsetLifted
                ? 'Klik gagang untuk meletakkan (On-Hook)'
                : 'Klik gagang untuk mengangkat (Off-Hook)'
            }
            aria-label={`Handset Ext ${phone.id}`}
            className={`relative z-10 w-11 h-36 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col items-center justify-between py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              phone.handsetLifted
                ? '-translate-y-4 -translate-x-1 -rotate-6 scale-105 bg-gradient-to-b from-cyan-800 via-slate-700 to-cyan-900 border-cyan-400/70 shadow-[0_14px_24px_rgba(6,182,212,0.35)]'
                : isRingingIn
                ? 'animate-handset-ring bg-gradient-to-b from-red-700/80 via-slate-700 to-green-800/80 border-yellow-400 shadow-[0_0_16px_rgba(250,204,21,0.5)]'
                : 'bg-gradient-to-b from-slate-600 via-slate-700 to-slate-800 border-slate-500/60 hover:border-cyan-400/70 hover:-translate-y-1 shadow-md'
            }`}
          >
            <div className="w-6 h-5 rounded-lg bg-slate-900/80 border border-slate-600/50 flex flex-col items-center justify-center gap-0.5">
              <span className="w-3.5 h-0.5 bg-slate-500 rounded-full" />
              <span className="w-3.5 h-0.5 bg-slate-500 rounded-full" />
              <span className="w-3.5 h-0.5 bg-slate-500 rounded-full" />
            </div>

            <span className="font-mono text-[9px] font-bold tracking-wider text-slate-200 -rotate-90 whitespace-nowrap">
              {isRingingIn ? 'ANSWER' : phone.handsetLifted ? 'OFF-HOOK' : 'HANDSET'}
            </span>

            <div className="w-5 h-3.5 rounded-md bg-slate-900/80 border border-slate-600/50 flex items-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            </div>
          </button>

          <svg className="w-8 h-4 text-slate-600" viewBox="0 0 32 16" fill="none">
            <path
              d="M4 2 C 8 14, 12 2, 16 14 C 20 2, 24 14, 28 2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Right Console: LCD Screen + Keypad + Softkeys */}
        <div className="flex flex-col gap-2">
          {/* Mini Digital LCD */}
          <div className="rounded-lg bg-[#051521] border border-cyan-900/70 px-2.5 py-2 shadow-inner min-h-[70px] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[10px] font-mono text-cyan-400/80">
              <span>{phone.ipAddress}</span>
              {(isConnected || isOnHold) && (
                <span className="text-green-300 font-semibold">
                  {formatDuration(phone.callStartedAt, tick)}
                </span>
              )}
            </div>

            <div className="my-0.5">
              {phone.transferTargetMode ? (
                <div className="text-xs font-mono text-yellow-300">
                  XFER TO: {phone.dialBuffer || '___'}
                </div>
              ) : isRingingIn ? (
                <div className="flex items-center gap-1.5 text-xs font-mono text-yellow-300 font-semibold">
                  <PhoneIncoming className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {phone.callViaIvr
                      ? 'Incoming Call via IVR'
                      : phone.remoteParty === 'PSTN'
                      ? 'PSTN +62-21-555-0199'
                      : `Incoming: Ext ${phone.remoteParty}`}
                  </span>
                </div>
              ) : isConnected || isOnHold ? (
                <div className="flex items-center gap-1.5 text-xs font-mono text-green-300 font-semibold">
                  {isOnHold ? (
                    <Pause className="w-3.5 h-3.5 text-orange-400" />
                  ) : (
                    <PhoneOutgoing className="w-3.5 h-3.5" />
                  )}
                  <span className="truncate">
                    {isOnHold ? 'On Hold: ' : 'Connected: '}
                    {phone.remoteParty === 'PSTN'
                      ? phone.callViaIvr
                        ? 'PSTN via IVR'
                        : 'PSTN Luar'
                      : `Ext ${phone.remoteParty}`}
                  </span>
                </div>
              ) : isRingingOut ? (
                <div className="text-xs font-mono text-yellow-200">
                  Calling Ext {phone.remoteParty}...
                </div>
              ) : phone.handsetLifted ? (
                <div className="text-sm font-mono font-bold text-cyan-100 tracking-wider">
                  {phone.dialBuffer ? `Dialing: ${phone.dialBuffer}` : 'Dial Tone Ready'}
                </div>
              ) : isBusy ? (
                <div className="text-xs font-mono text-red-300">
                  Busy / DND {phone.forwardOnBusyTo ? `→ Fwd ${phone.forwardOnBusyTo}` : ''}
                </div>
              ) : (
                <div className="text-xs font-mono text-slate-400">
                  Idle · {phone.forwardOnBusyTo ? `Fwd → ${phone.forwardOnBusyTo}` : 'SIP Ready'}
                </div>
              )}
            </div>

            {phone.transferTargetMode && (
              <div className="flex items-center gap-1 mt-1">
                {otherExtensions.map((targetId) => (
                  <button
                    key={targetId}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCompleteTransfer(phone.id, targetId);
                    }}
                    className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 hover:bg-cyan-500/40 cursor-pointer"
                  >
                    → {targetId}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3x4 DTMF Keypad */}
          <div className="grid grid-cols-3 gap-1">
            {KEYPAD_KEYS.map(({ digit, letters }) => (
              <button
                key={digit}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPressDigit(phone.id, digit);
                }}
                className="h-7 rounded bg-[#1D273B] hover:bg-[#283652] active:translate-y-px border border-slate-700/80 flex items-center justify-center gap-1 text-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
              >
                <span className="font-mono text-xs font-bold leading-none">{digit}</span>
                {letters && (
                  <span className="text-[8px] font-sans text-slate-400 leading-none">{letters}</span>
                )}
              </button>
            ))}
          </div>

          {/* Call / Answer + End / Clear Row */}
          <div className="grid grid-cols-2 gap-1 pt-0.5">
            {isRingingIn ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAnswer(phone.id);
                }}
                className="h-7 rounded bg-green-600 hover:bg-green-500 text-white font-mono text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <PhoneIncoming className="w-3 h-3" />
                Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCall(phone.id);
                }}
                disabled={!phone.handsetLifted && !phone.dialBuffer}
                className="h-7 rounded bg-green-600/90 hover:bg-green-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-mono text-[10px] font-bold flex items-center justify-center cursor-pointer transition-colors"
                title="Panggil nomor di LCD"
              >
                Call
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (phone.handsetLifted) onHangup(phone.id);
                else onClearDigit(phone.id);
              }}
              disabled={!phone.handsetLifted && !phone.dialBuffer}
              className="h-7 rounded bg-red-600/85 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-mono text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
              title={phone.handsetLifted ? 'Tutup panggilan' : 'Hapus digit'}
            >
              {phone.handsetLifted ? (
                <>
                  <PhoneOff className="w-3 h-3" />
                  <span>End</span>
                </>
              ) : (
                <>
                  <Delete className="w-3 h-3" />
                  <span>Clear</span>
                </>
              )}
            </button>
          </div>

          {/* Dedicated Hold / Transfer / Forward Softkeys */}
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleHold(phone.id);
              }}
              disabled={!isConnected && !isOnHold}
              className={`h-7 rounded font-mono text-[10px] font-bold flex items-center justify-center transition-colors cursor-pointer ${
                isOnHold
                  ? 'bg-orange-500 text-slate-950'
                  : 'bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:text-slate-600 text-slate-200'
              }`}
              title="Hold / Resume panggilan"
            >
              Hold
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleTransfer(phone.id);
              }}
              disabled={!isConnected && !isOnHold}
              className={`h-7 rounded font-mono text-[10px] font-bold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                phone.transferTargetMode
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:text-slate-600 text-slate-200'
              }`}
              title="Transfer panggilan ke ekstensi lain"
            >
              <ArrowRightLeft className="w-2.5 h-2.5" />
              <span>Transfer</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCycleForward(phone.id);
              }}
              className={`h-7 rounded font-mono text-[10px] font-bold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                phone.forwardOnBusyTo
                  ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200 hover:bg-amber-500/30'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
              }`}
              title="Atur Call Forward saat sibuk"
            >
              <PhoneForwarded className="w-2.5 h-2.5" />
              <span>{phone.forwardOnBusyTo ? `Fwd:${phone.forwardOnBusyTo}` : 'Forward'}</span>
            </button>
          </div>

          {/* DND / Busy Status Strip */}
          <div className="flex items-center justify-between pt-0.5 text-[10px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleBusy(phone.id);
              }}
              className={`w-full py-0.5 rounded font-mono font-medium border transition-colors cursor-pointer ${
                phone.isBusyDnd
                  ? 'bg-red-500/20 text-red-200 border-red-500/50'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {phone.isBusyDnd ? 'Status: Sibuk (DND ON)' : 'Status: Tersedia (Klik untuk Sibuk)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
