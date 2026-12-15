import React, { useState } from 'react';
import { Bot, GitBranch, Monitor, Radio, Terminal, X } from 'lucide-react';
import {
  ActiveLinkFlow,
  AiScenarioResponse,
  ExtensionId,
  ExtensionState,
  IvrConfig,
  NetworkImpairment,
  PstnLineState,
  SipLogEntry,
} from '../types/telephony';
import { AiControlConsole } from './AiControlConsole';

interface MonitorFocusModalProps {
  open: boolean;
  onClose: () => void;
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  impairment: NetworkImpairment;
  mosScore: number;
  isNetworkDegraded: boolean;
  activeFlows: ActiveLinkFlow[];
  sipLogs: SipLogEntry[];
  ivrConfig: IvrConfig;
  activeScenarioTitle: string | null;
  activeScenarioSummary: string | null;
  scenarioRunning: boolean;
  scenarioStepIndex: number;
  scenarioTotalSteps: number;
  activeStepNote: string | null;
  onUpdateIvrConfig: (patch: Partial<IvrConfig>) => void;
  onRunScenario: (scenario: AiScenarioResponse) => void;
  onStopScenario: () => void;
  onUpdateImpairment: (patch: Partial<NetworkImpairment>) => void;
  onSetForwardingRule: (ext: ExtensionId, target: ExtensionId | null) => void;
  onToggleBusy: (ext: ExtensionId) => void;
  onTriggerPstn: () => void;
  onPressIvr: (digit: '1' | '2' | '3') => void;
  onHangupPstn: () => void;
}

type FocusTab = 'matrix' | 'dialplan' | 'sip' | 'ai';

export const MonitorFocusModal: React.FC<MonitorFocusModalProps> = ({
  open,
  onClose,
  extensions,
  pstn,
  impairment,
  mosScore,
  isNetworkDegraded,
  activeFlows,
  sipLogs,
  ivrConfig,
  activeScenarioTitle,
  activeScenarioSummary,
  scenarioRunning,
  scenarioStepIndex,
  scenarioTotalSteps,
  activeStepNote,
  onUpdateIvrConfig,
  onRunScenario,
  onStopScenario,
  onUpdateImpairment,
  onSetForwardingRule,
  onToggleBusy,
  onTriggerPstn,
  onPressIvr,
  onHangupPstn,
}) => {
  const [tab, setTab] = useState<FocusTab>('matrix');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border border-slate-700 bg-[#0A101C] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-[#080D17]">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-white">
                Monitor Komputer Utama — Focus Mode
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                MOS {mosScore.toFixed(2)} · Codec {impairment.codec} · Jitter {impairment.jitterMs}ms · Loss {impairment.packetLossPct}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Kembali ke Meja</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-2 bg-[#070B13] border-b border-slate-800">
          <button
            type="button"
            onClick={() => setTab('matrix')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'matrix'
                ? 'bg-slate-800 text-cyan-300 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Switching Matrix</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('dialplan')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'dialplan'
                ? 'bg-slate-800 text-cyan-300 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Dial Plan &amp; IVR</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('sip')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'sip'
                ? 'bg-slate-800 text-cyan-300 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>SIP Protocol Log</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ai')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'ai'
                ? 'bg-slate-800 text-cyan-300 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Scenario Terminal</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto lab-scroll space-y-4">
          {tab === 'matrix' && (
            <div className="space-y-4">
              {/* Call Status Table */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(['101', '102', '103'] as ExtensionId[]).map((id) => {
                  const ext = extensions[id];
                  return (
                    <div
                      key={id}
                      className="rounded-xl border border-slate-800 bg-[#0D1526] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="font-bold text-white">EXT {ext.id}</span>
                        <span className="text-cyan-300">{ext.status}</span>
                      </div>
                      <div className="text-xs text-slate-400">{ext.role}</div>
                      <div className="font-mono text-[11px] text-slate-300 pt-1 border-t border-slate-800">
                        {ext.remoteParty
                          ? `Terhubung: ${ext.remoteParty === 'PSTN' ? 'PSTN Luar' : `Ext ${ext.remoteParty}`}`
                          : 'Standby · Menunggu Panggilan'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Switching Flows */}
              <div className="rounded-xl border border-slate-800 bg-[#080D17] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold text-slate-100">
                    Aliran Paket &amp; Switching Aktif
                  </h3>
                  {pstn.status === 'IDLE' ? (
                    <button
                      type="button"
                      onClick={onTriggerPstn}
                      className="px-3 py-1 rounded bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-mono cursor-pointer"
                    >
                      Simulasi PSTN Masuk → IVR
                    </button>
                  ) : pstn.status === 'IVR_MENU' ? (
                    <div className="flex items-center gap-1.5">
                      {(['1', '2', '3'] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onPressIvr(d)}
                          className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400 text-cyan-100 text-xs font-mono font-bold cursor-pointer"
                        >
                          Tekan {d}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={onHangupPstn}
                        className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs font-mono cursor-pointer"
                      >
                        Tutup PSTN
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onHangupPstn}
                      className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs font-mono cursor-pointer"
                    >
                      Putus PSTN
                    </button>
                  )}
                </div>

                {activeFlows.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Tidak ada aliran panggilan aktif saat ini.
                  </p>
                ) : (
                  <div className="space-y-2 font-mono text-xs">
                    {activeFlows.map((flow) => (
                      <div
                        key={flow.id}
                        className="rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 flex items-center justify-between"
                      >
                        <span className="text-slate-100">{flow.label}</span>
                        <span
                          className={
                            isNetworkDegraded || flow.kind === 'degraded'
                              ? 'text-rose-400 font-bold'
                              : flow.kind === 'hold'
                              ? 'text-orange-400 font-bold'
                              : flow.kind === 'voice'
                              ? 'text-emerald-400 font-bold'
                              : 'text-yellow-300 font-bold'
                          }
                        >
                          {flow.from} → {flow.to}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'dialplan' && (
            <div className="rounded-xl border border-slate-800 bg-[#080D17] p-4 space-y-4">
              <h3 className="font-display text-sm font-bold text-white">
                Konfigurasi Dial Plan &amp; Menu IVR
              </h3>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Greeting IVR</label>
                <input
                  type="text"
                  value={ivrConfig.greeting}
                  onChange={(e) => onUpdateIvrConfig({ greeting: e.target.value })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['1', '2', '3'] as const).map((digit) => (
                  <div key={digit} className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                    <label className="block font-mono text-xs text-cyan-300 mb-1">
                      Tombol {digit}
                    </label>
                    <select
                      value={ivrConfig.routes[digit]}
                      onChange={(e) =>
                        onUpdateIvrConfig({
                          routes: { ...ivrConfig.routes, [digit]: e.target.value as ExtensionId },
                        })
                      }
                      className="w-full rounded bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs font-mono text-slate-100"
                    >
                      <option value="101">Ext 101 (Operator)</option>
                      <option value="102">Ext 102 (Tech Support)</option>
                      <option value="103">Ext 103 (Finance)</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(tab === 'sip' || tab === 'ai') && (
            <AiControlConsole
              activeTab={tab === 'sip' ? 'sip' : 'ai'}
              onTabChange={(t) => setTab(t === 'sip' ? 'sip' : 'ai')}
              extensions={extensions}
              pstn={pstn}
              impairment={impairment}
              mosScore={mosScore}
              isNetworkDegraded={isNetworkDegraded}
              sipLogs={sipLogs}
              activeScenarioTitle={activeScenarioTitle}
              activeScenarioSummary={activeScenarioSummary}
              scenarioRunning={scenarioRunning}
              scenarioStepIndex={scenarioStepIndex}
              scenarioTotalSteps={scenarioTotalSteps}
              activeStepNote={activeStepNote}
              onRunScenario={onRunScenario}
              onStopScenario={onStopScenario}
              onUpdateImpairment={onUpdateImpairment}
              onSetForwardingRule={onSetForwardingRule}
              onToggleBusy={onToggleBusy}
            />
          )}
        </div>
      </div>
    </div>
  );
};
