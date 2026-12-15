import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Play,
  RotateCcw,
  Send,
  Settings2,
  Square,
  Terminal,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../data/presets';
import {
  AiScenarioResponse,
  CodecType,
  ExtensionId,
  ExtensionState,
  NetworkImpairment,
  PstnLineState,
  SipLogEntry,
} from '../types/telephony';

export type ConsoleTab = 'ai' | 'sip' | 'config';

interface AiControlConsoleProps {
  activeTab: ConsoleTab;
  onTabChange: (tab: ConsoleTab) => void;
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  impairment: NetworkImpairment;
  mosScore: number;
  isNetworkDegraded: boolean;
  sipLogs: SipLogEntry[];
  activeScenarioTitle: string | null;
  activeScenarioSummary: string | null;
  scenarioRunning: boolean;
  scenarioStepIndex: number;
  scenarioTotalSteps: number;
  activeStepNote: string | null;
  onRunScenario: (scenario: AiScenarioResponse) => void;
  onStopScenario: () => void;
  onUpdateImpairment: (patch: Partial<NetworkImpairment>) => void;
  onSetForwardingRule: (ext: ExtensionId, target: ExtensionId | null) => void;
  onToggleBusy: (ext: ExtensionId) => void;
  onAiLoadingChange?: (loading: boolean) => void;
}

export const AiControlConsole: React.FC<AiControlConsoleProps> = ({
  activeTab,
  onTabChange,
  extensions,
  pstn,
  impairment,
  mosScore,
  isNetworkDegraded,
  sipLogs,
  activeScenarioTitle,
  activeScenarioSummary,
  scenarioRunning,
  scenarioStepIndex,
  scenarioTotalSteps,
  activeStepNote,
  onRunScenario,
  onStopScenario,
  onUpdateImpairment,
  onSetForwardingRule,
  onToggleBusy,
  onAiLoadingChange,
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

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
        throw new Error(data?.error || 'Gagal menjalankan skenario AI.');
      }

      if (Array.isArray(data?.steps) && data.steps.length > 0) {
        onRunScenario(data as AiScenarioResponse);
        setPromptInput('');
      } else {
        setAiError('AI tidak menghasilkan langkah simulasi yang dapat dijalankan.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan koneksi ke server AI.';
      setAiError(msg);
    } finally {
      setAiLoading(false);
      onAiLoadingChange?.(false);
    }
  };

  return (
    <aside className="flex flex-col rounded-2xl border border-slate-800 bg-[#101725] overflow-hidden shadow-xl">
      {/* Segmented Console Navigation Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1.5 bg-[#0A0F1A] border-b border-slate-800">
        <button
          type="button"
          onClick={() => onTabChange('ai')}
          className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'ai'
              ? 'bg-slate-800 text-cyan-300 border border-slate-700'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>AI Skenario</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('sip')}
          className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'sip'
              ? 'bg-slate-800 text-cyan-300 border border-slate-700'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Log SIP ({sipLogs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('config')}
          className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'config'
              ? 'bg-slate-800 text-cyan-300 border border-slate-700'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>PABX &amp; QoS</span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 p-4 flex flex-col gap-4 max-h-[820px] overflow-y-auto lab-scroll">
        {activeTab === 'ai' && (
          <>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-100">
                AI Scenario Terminal
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Perintah AI otomatis menggerakkan LED PABX, kabel jaringan, layar LCD telepon, dan nada dering di atas meja.
              </p>

              <form onSubmit={handleSubmitAiPrompt} className="mt-3 flex flex-col gap-2">
                <textarea
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Masukkan perintah skenario telepon khusus... (contoh: Simulasikan panggilan masuk PSTN ke IVR lalu tekan 2 ke Tech Support)"
                  className="w-full rounded-lg bg-[#090E18] border border-slate-700 focus:border-cyan-500 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    AI-Synced Workbench
                  </span>
                  <button
                    type="submit"
                    disabled={aiLoading || !promptInput.trim()}
                    className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{aiLoading ? 'Menyusun Skenario...' : 'Jalankan Perintah AI'}</span>
                  </button>
                </div>
              </form>

              {aiError && (
                <div className="mt-2 rounded-lg bg-red-950/50 border border-red-500/40 px-3 py-2 text-xs text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}
            </div>

            {activeScenarioTitle && (
              <div className="rounded-xl bg-[#0A1322] border border-cyan-500/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold text-cyan-200">
                    {activeScenarioTitle}
                  </span>
                  {scenarioRunning && (
                    <button
                      type="button"
                      onClick={onStopScenario}
                      className="px-2 py-1 rounded bg-red-600/80 hover:bg-red-500 text-white text-[10px] font-mono font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Square className="w-2.5 h-2.5" />
                      Hentikan
                    </button>
                  )}
                </div>
                {activeScenarioSummary && (
                  <p className="text-xs text-slate-300 leading-relaxed">{activeScenarioSummary}</p>
                )}
                <div className="pt-1 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-cyan-400">
                    Langkah {scenarioStepIndex}/{scenarioTotalSteps}
                  </span>
                  <span className={scenarioRunning ? 'text-yellow-300' : 'text-green-400'}>
                    {scenarioRunning ? 'BERJALAN' : 'SELESAI'}
                  </span>
                </div>
                {activeStepNote && (
                  <div className="text-[11px] font-mono text-slate-200 bg-slate-900/90 rounded px-2.5 py-1.5">
                    {activeStepNote}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold text-slate-200">
                  Skenario Instan Lab Telephony
                </h3>
                <span className="text-[11px] font-mono text-slate-500">4 Preset Siap Pakai</span>
              </div>

              <div className="space-y-2">
                {PRESET_SCENARIOS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onRunScenario(preset.scenario)}
                    className="w-full text-left rounded-xl border border-slate-800 hover:border-cyan-500/60 bg-[#0C1320] hover:bg-[#111C2F] p-3 transition-all cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono text-cyan-400">
                          {preset.shortTag} · {preset.scenario.steps.length} langkah
                        </div>
                        <div className="text-xs font-medium text-slate-100 leading-snug">
                          {preset.label}
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 group-hover:bg-cyan-500 group-hover:text-slate-950 text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
                        <Play className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'sip' && (
          <div className="flex flex-col gap-3 h-full">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-100">
                Live Log Protokol SIP &amp; FXO
              </h2>
              <p className="text-xs text-slate-400">
                Rekaman pesan signaling SIP (INVITE, 180, 200 OK, REFER, BYE).
              </p>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              {sipLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg bg-[#090E18] border border-slate-800/90 px-2.5 py-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-bold ${
                        log.level === 'success'
                          ? 'text-green-400'
                          : log.level === 'warning'
                          ? 'text-orange-400'
                          : log.level === 'error'
                          ? 'text-red-400'
                          : log.level === 'signal'
                          ? 'text-yellow-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {log.method}
                    </span>
                    <span className="text-[10px] text-slate-500">{log.timestamp}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{log.direction}</div>
                  <div className="text-slate-200 font-sans text-xs leading-snug">{log.detail}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'config' && (
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-100">
                    Simulasi Gangguan Jaringan VoIP
                  </h2>
                  <p className="text-xs text-slate-400">
                    Uji pengaruh Jitter, Latency, dan Packet Loss terhadap kualitas suara (MOS).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateImpairment({ jitterMs: 4, delayMs: 14, packetLossPct: 0 })
                  }
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Normal
                </button>
              </div>

              <div className="rounded-xl bg-[#090E18] border border-slate-800 p-3 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-slate-400">
                    ESTIMASI KUALITAS SUARA (ITU-T MOS)
                  </div>
                  <div className="text-2xl font-mono font-bold text-slate-100 mt-0.5">
                    {mosScore.toFixed(2)}{' '}
                    <span className="text-xs font-normal text-slate-400">/ 4.50</span>
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-xs font-bold ${
                      isNetworkDegraded ? 'text-red-400' : 'text-green-400'
                    }`}
                  >
                    <Activity className="w-4 h-4" />
                    {mosScore >= 4.0 ? 'EXCELLENT' : mosScore >= 3.2 ? 'DEGRADED' : 'CRITICAL'}
                  </span>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {impairment.codec}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Codec Audio RTP</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['G.711 u-Law', 'G.729', 'Opus 48k'] as CodecType[]).map((codec) => (
                    <button
                      key={codec}
                      type="button"
                      onClick={() => onUpdateImpairment({ codec })}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                        impairment.codec === codec
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-semibold'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {codec}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Jitter</span>
                    <span className="font-mono text-cyan-300">{impairment.jitterMs} ms</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    value={impairment.jitterMs}
                    onChange={(e) => onUpdateImpairment({ jitterMs: Number(e.target.value) })}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Latency / Delay</span>
                    <span className="font-mono text-cyan-300">{impairment.delayMs} ms</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={500}
                    value={impairment.delayMs}
                    onChange={(e) => onUpdateImpairment({ delayMs: Number(e.target.value) })}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Packet Loss</span>
                    <span className="font-mono text-red-300">{impairment.packetLossPct} %</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={impairment.packetLossPct}
                    onChange={(e) => onUpdateImpairment({ packetLossPct: Number(e.target.value) })}
                    className="w-full accent-red-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2.5">
              <h3 className="font-display text-xs font-bold text-slate-200">
                Routing &amp; Call Forwarding Saat Sibuk (CFB)
              </h3>
              {(['101', '102', '103'] as ExtensionId[]).map((extId) => {
                const ext = extensions[extId];
                return (
                  <div
                    key={extId}
                    className="rounded-lg bg-[#090E18] border border-slate-800 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-slate-100">
                        Ext {ext.id} · {ext.role}
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleBusy(extId)}
                        className={`mt-1 text-[11px] font-mono cursor-pointer ${
                          ext.isBusyDnd ? 'text-red-400' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Status Sibuk (DND): {ext.isBusyDnd ? 'AKTIF' : 'NONAKTIF'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">Teruskan ke:</span>
                      <select
                        value={ext.forwardOnBusyTo ?? ''}
                        onChange={(e) =>
                          onSetForwardingRule(
                            extId,
                            e.target.value ? (e.target.value as ExtensionId) : null
                          )
                        }
                        className="rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs font-mono text-slate-100 cursor-pointer"
                      >
                        <option value="">Tidak ada</option>
                        {(['101', '102', '103'] as ExtensionId[])
                          .filter((id) => id !== extId)
                          .map((targetId) => (
                            <option key={targetId} value={targetId}>
                              Ext {targetId}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
