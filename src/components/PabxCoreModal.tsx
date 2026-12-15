import React, { useState } from 'react';
import {
  Activity,
  Cpu,
  GitBranch,
  HardDrive,
  PhoneIncoming,
  RotateCcw,
  Server,
  Volume2,
  X,
} from 'lucide-react';
import { telephonyAudio } from '../audio/telephonyAudio';
import {
  ActiveLinkFlow,
  CodecType,
  ExtensionId,
  ExtensionState,
  IvrConfig,
  NetworkImpairment,
  PhoneStatus,
  PstnLineState,
} from '../types/telephony';

interface PabxCoreModalProps {
  open: boolean;
  onClose: () => void;
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  impairment: NetworkImpairment;
  mosScore: number;
  ivrConfig: IvrConfig;
  activeFlows: ActiveLinkFlow[];
  onUpdateImpairment: (patch: Partial<NetworkImpairment>) => void;
  onUpdateIvrConfig: (patch: Partial<IvrConfig>) => void;
  onSetForwardingRule: (ext: ExtensionId, target: ExtensionId | null) => void;
  onToggleBusy: (ext: ExtensionId) => void;
  onTriggerPstn: () => void;
  onTestRingExt: (ext: ExtensionId) => void;
}

type PabxModuleTab = 'hardware' | 'matrix' | 'routing';

const CODEC_META: Record<CodecType, { bw: string; payload: string; desc: string }> = {
  'G.711 u-Law': {
    bw: '64 kbps (+overhead 87.2 kbps)',
    payload: 'PT 0 · 8 kHz PCM',
    desc: 'Standar PSTN & TDM uncompressed dengan latensi proses minimal.',
  },
  'G.729': {
    bw: '8 kbps (+overhead 31.2 kbps)',
    payload: 'PT 18 · CS-ACELP',
    desc: 'Kompresi bandwidth tinggi untuk SIP Trunk kapasitas terbatas.',
  },
  'Opus 48k': {
    bw: '32–48 kbps VBR',
    payload: 'PT 111 · Wideband',
    desc: 'Codec VoIP modern adaptif terhadap jitter dan packet loss.',
  },
};

export const PabxCoreModal: React.FC<PabxCoreModalProps> = ({
  open,
  onClose,
  extensions,
  pstn,
  impairment,
  mosScore,
  ivrConfig,
  activeFlows,
  onUpdateImpairment,
  onUpdateIvrConfig,
  onSetForwardingRule,
  onToggleBusy,
  onTriggerPstn,
  onTestRingExt,
}) => {
  const [tab, setTab] = useState<PabxModuleTab>('hardware');
  const [diagBanner, setDiagBanner] = useState<string | null>(null);

  if (!open) return null;

  const getFxsVoltage = (ext: ExtensionState) => {
    if (ext.status === PhoneStatus.RINGING_IN) return '90 V AC (Ring)';
    if (ext.handsetLifted) return '-9.4 V DC (Loop Closed)';
    return '-48.0 V DC (On-Hook)';
  };

  const handleRingGeneratorTest = (extId: ExtensionId) => {
    telephonyAudio.playIncomingRing();
    setDiagBanner(`Ring Generator 90V AC diuji pada Port FXS ${extId} — Nada dering dikirim.`);
    onTestRingExt(extId);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border border-slate-700 bg-[#0D1422] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0A101B]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center">
              <Server className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Inspeksi Internal PABX Core — Komponen &amp; Modul Perangkat
              </h2>
              <p className="font-mono text-xs text-slate-400">
                Klik modul internal di bawah untuk mensimulasikan port fisik, DSP codec, QoS, dan routing IVR
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Tutup modal Inspeksi PABX Core"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clickable Internal Chassis Modules Blueprint */}
        <div className="px-5 pt-4 pb-3 bg-[#080D16] border-b border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setTab('hardware')}
              className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                tab === 'hardware'
                  ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.15)]'
                  : 'bg-[#0C1322] border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-cyan-300">MODUL 01 · PCB FXS/FXO</span>
                <HardDrive className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-xs font-semibold text-white mt-1">
                Hardware &amp; Port Status
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Tegangan -48V, Ring Generator, Trunk FXO/SIP
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('matrix')}
              className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                tab === 'matrix'
                  ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.15)]'
                  : 'bg-[#0C1322] border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-green-300">MODUL 02 · DSP ENGINE</span>
                <Cpu className="w-4 h-4 text-green-400" />
              </div>
              <div className="text-xs font-semibold text-white mt-1">
                Switching Matrix, Codec &amp; QoS
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                G.711/G.729/Opus, Simulasi Jitter &amp; Packet Loss
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('routing')}
              className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                tab === 'routing'
                  ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.15)]'
                  : 'bg-[#0C1322] border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-yellow-300">MODUL 03 · IVR CPU</span>
                <GitBranch className="w-4 h-4 text-yellow-400" />
              </div>
              <div className="text-xs font-semibold text-white mt-1">
                Routing Table &amp; IVR Config
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Edit tombol IVR 1/2/3, Prefix &amp; Call Forwarding
              </div>
            </button>
          </div>

          {diagBanner && (
            <div className="mt-2.5 rounded-lg bg-emerald-950/50 border border-emerald-500/40 px-3 py-1.5 text-xs font-mono text-emerald-200 flex items-center justify-between">
              <span>{diagBanner}</span>
              <button
                type="button"
                onClick={() => setDiagBanner(null)}
                className="text-emerald-400 hover:text-white cursor-pointer ml-2"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto lab-scroll space-y-5">
          {tab === 'hardware' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Port Fisik &amp; Simulasi Sinyal Analog/SIP
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerPstn();
                    setDiagBanner('Sinyal Ring FXO PSTN dikirim ke IVR Node.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-500/50 text-yellow-200 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneIncoming className="w-3.5 h-3.5" />
                  Simulasi Ring Port FXO (PSTN)
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/90 text-slate-400 font-mono">
                    <tr>
                      <th className="px-3.5 py-2.5">Port Fisik</th>
                      <th className="px-3.5 py-2.5">Perangkat / Trunk</th>
                      <th className="px-3.5 py-2.5">Status Link</th>
                      <th className="px-3.5 py-2.5">Tegangan Line</th>
                      <th className="px-3.5 py-2.5">Uji Komponen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-[#0A101B] font-mono">
                    {(['101', '102', '103'] as ExtensionId[]).map((id) => {
                      const ext = extensions[id];
                      const active = ext.status !== PhoneStatus.IDLE;
                      return (
                        <tr key={id}>
                          <td className="px-3.5 py-2.5 text-cyan-300 font-semibold">{ext.portLabel}</td>
                          <td className="px-3.5 py-2.5 font-sans text-slate-200">
                            Ext {ext.id} — {ext.role}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className={active ? 'text-green-400 font-bold' : 'text-slate-400'}>
                              {ext.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-300">{getFxsVoltage(ext)}</td>
                          <td className="px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => handleRingGeneratorTest(id)}
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-cyan-600/30 border border-slate-700 hover:border-cyan-400 text-cyan-200 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                              Test Ring 90V
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="px-3.5 py-2.5 text-yellow-300 font-semibold">FXO 1 / PSTN</td>
                      <td className="px-3.5 py-2.5 font-sans text-slate-200">
                        PSTN Analog Line ({pstn.callerNumber})
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className={pstn.status !== 'IDLE' ? 'text-yellow-300 font-bold' : 'text-green-400'}>
                          {pstn.status === 'IDLE' ? 'ON-HOOK READY' : pstn.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-300">
                        {pstn.status !== 'IDLE' ? '-11.5 V DC (Seized)' : '-48.2 V DC'}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-400">FXO Bridge OK</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-cyan-300 font-semibold">WAN / SIP TRK</td>
                      <td className="px-3.5 py-2.5 font-sans text-slate-200">
                        SIP Trunk Carrier Gateway
                      </td>
                      <td className="px-3.5 py-2.5 text-green-400">UP · 1000Mbps</td>
                      <td className="px-3.5 py-2.5 text-slate-400">Ethernet RJ-45</td>
                      <td className="px-3.5 py-2.5 text-green-400">200 OK Registered</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'matrix' && (
            <div className="space-y-5">
              {/* Codec Engine Selector */}
              <div className="space-y-2">
                <h3 className="font-display text-xs font-bold text-slate-200">
                  Codec Engine &amp; Alokasi Bandwidth RTP
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['G.711 u-Law', 'G.729', 'Opus 48k'] as CodecType[]).map((codec) => {
                    const selected = impairment.codec === codec;
                    const meta = CODEC_META[codec];
                    return (
                      <button
                        key={codec}
                        type="button"
                        onClick={() => onUpdateImpairment({ codec })}
                        className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-cyan-500/15 border-cyan-400 text-white'
                            : 'bg-[#0A101B] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold">{codec}</span>
                          {selected && <span className="font-mono text-[10px] text-cyan-300">AKTIF</span>}
                        </div>
                        <div className="font-mono text-[11px] text-cyan-300/90 mt-1">{meta.bw}</div>
                        <div className="font-mono text-[10px] text-slate-400 mt-0.5">{meta.payload}</div>
                        <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{meta.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Integrated VoIP QoS & Impairment Simulator */}
              <div className="rounded-xl border border-slate-800 bg-[#0A101B] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-400" />
                    <span className="font-display text-xs font-bold text-white">
                      Simulasi Gangguan Jaringan (Jitter, Delay, Packet Loss)
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-mono text-xs font-bold ${mosScore < 3.6 ? 'text-red-400' : 'text-green-400'}`}>
                      MOS: {mosScore.toFixed(2)} / 4.50
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateImpairment({ jitterMs: 4, delayMs: 14, packetLossPct: 0 })}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset Normal
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                      <span className="text-slate-300">Delay / Latency</span>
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

              {/* Active Switching Matrix Channels */}
              <div className="space-y-2">
                <h3 className="font-display text-xs font-bold text-slate-200">
                  Kanal Switching Aktif (TDM / RTP Matrix)
                </h3>
                {activeFlows.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-[#0A101B] px-4 py-5 text-center text-xs text-slate-400">
                    Belum ada kanal suara/signaling yang aktif saat ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeFlows.map((flow) => (
                      <div
                        key={flow.id}
                        className="rounded-xl border border-slate-800 bg-[#0A101B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-cyan-300 font-bold">
                            {flow.from} → {flow.to}
                          </span>
                          <span className="text-slate-300">({flow.label})</span>
                        </div>
                        <span className="text-slate-400">{CODEC_META[impairment.codec].bw}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'routing' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-[#0A101B] p-4 space-y-3">
                <h3 className="font-display text-xs font-bold text-slate-100">
                  Konfigurasi Inbound PSTN &amp; Auto-Attendant IVR
                </h3>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Pesan Suara Sambutan IVR (Text-to-Speech)
                  </label>
                  <input
                    type="text"
                    value={ivrConfig.greeting}
                    onChange={(e) => onUpdateIvrConfig({ greeting: e.target.value })}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['1', '2', '3'] as const).map((key) => (
                    <div key={key} className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
                      <label className="block font-mono text-[11px] text-cyan-300 mb-1">
                        DTMF Tekan &quot;{key}&quot; →
                      </label>
                      <select
                        value={ivrConfig.routes[key]}
                        onChange={(e) =>
                          onUpdateIvrConfig({
                            routes: {
                              ...ivrConfig.routes,
                              [key]: e.target.value as ExtensionId,
                            },
                          })
                        }
                        className="w-full rounded bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs font-mono text-slate-100 cursor-pointer"
                      >
                        <option value="101">Ext 101 (Operator)</option>
                        <option value="102">Ext 102 (Tech Support)</option>
                        <option value="103">Ext 103 (Finance)</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0A101B] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold text-slate-100">
                    Tabel Dial Plan Internal &amp; Call Forwarding (CFB)
                  </h3>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">Outbound Prefix:</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={ivrConfig.outboundPrefix}
                      onChange={(e) => onUpdateIvrConfig({ outboundPrefix: e.target.value })}
                      className="w-12 text-center rounded bg-slate-900 border border-slate-700 px-2 py-1 font-mono text-xs text-cyan-300"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {(['101', '102', '103'] as ExtensionId[]).map((extId) => {
                    const ext = extensions[extId];
                    return (
                      <div
                        key={extId}
                        className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-white">Ext {ext.id}</span>
                          <span className="text-slate-400 ml-2">{ext.role}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleBusy(extId)}
                            className={`px-2.5 py-1 rounded font-mono text-[11px] border cursor-pointer ${
                              ext.isBusyDnd
                                ? 'bg-red-500/20 border-red-500/50 text-red-300'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            {ext.isBusyDnd ? 'Sibuk (DND ON)' : 'Tersedia (DND OFF)'}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400">Forward Sibuk ke:</span>
                            <select
                              value={ext.forwardOnBusyTo ?? ''}
                              onChange={(e) =>
                                onSetForwardingRule(
                                  extId,
                                  e.target.value ? (e.target.value as ExtensionId) : null
                                )
                              }
                              className="rounded bg-slate-950 border border-slate-700 px-2 py-1 font-mono text-xs text-slate-100 cursor-pointer"
                            >
                              <option value="">Tidak ada</option>
                              {(['101', '102', '103'] as ExtensionId[])
                                .filter((id) => id !== extId)
                                .map((t) => (
                                  <option key={t} value={t}>
                                    Ext {t}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
