import React, { useState } from 'react';
import { Info, Monitor, Phone, Server, Volume2, X } from 'lucide-react';
import { telephonyAudio } from '../audio/telephonyAudio';
import {
  DeviceId,
  ExtensionId,
  ExtensionState,
  NetworkImpairment,
  PhoneStatus,
  PstnLineState,
} from '../types/telephony';

interface DeviceInspectorDrawerProps {
  deviceId: DeviceId | null;
  onClose: () => void;
  extensions: Record<ExtensionId, ExtensionState>;
  pstn: PstnLineState;
  impairment: NetworkImpairment;
  onOpenPabxModal: () => void;
  onOpenMonitorZoom: () => void;
  onToggleHandset: (id: ExtensionId) => void;
}

export const DeviceInspectorDrawer: React.FC<DeviceInspectorDrawerProps> = ({
  deviceId,
  onClose,
  extensions,
  pstn,
  impairment,
  onOpenPabxModal,
  onOpenMonitorZoom,
  onToggleHandset,
}) => {
  const [testNote, setTestNote] = useState<string | null>(null);

  if (!deviceId) return null;

  const isPhone = deviceId === '101' || deviceId === '102' || deviceId === '103';
  const phone = isPhone ? extensions[deviceId] : null;

  const title =
    deviceId === 'monitor'
      ? 'Monitor Komputer Utama'
      : deviceId === 'pabx'
      ? 'Unit PABX Central Core Switch'
      : `${phone?.name} — Ext ${phone?.id}`;

  const subtitle =
    deviceId === 'monitor'
      ? 'Workstation Switching Dashboard & AI Terminal'
      : deviceId === 'pabx'
      ? 'Central IP-PBX Hardware & Gateway Engine'
      : phone?.role ?? '';

  const rows: { label: string; value: string; highlight?: string }[] = [];

  if (deviceId === 'monitor') {
    rows.push(
      { label: 'IP Address Lokal', value: '192.168.10.10' },
      { label: 'MAC Address', value: '00:1B:63:84:45:0A' },
      { label: 'Port SIP Signaling', value: '5060 / UDP (Admin Monitor)' },
      { label: 'Port RTP Monitoring', value: '10000–20000 / UDP' },
      { label: 'Codec Aktif', value: impairment.codec },
      { label: 'Status Registrasi', value: 'Terhubung ke PABX Core (AI Studio Link)', highlight: 'text-green-400' },
      { label: 'Link Fisik', value: '1000 Mbps Full-Duplex · LAN Port 6' }
    );
  } else if (deviceId === 'pabx') {
    const activeCount = Object.values(extensions).filter((e) => e.status !== PhoneStatus.IDLE).length;
    rows.push(
      { label: 'IP Address Lokal', value: '192.168.10.1' },
      { label: 'MAC Address', value: '00:1B:63:84:45:01' },
      { label: 'Port SIP Proxy', value: '5060 / UDP & TCP' },
      { label: 'Rentang Port RTP', value: '16384–16420 / UDP' },
      { label: 'Codec Engine', value: impairment.codec },
      {
        label: 'Status Registrasi Trunk',
        value: `SIP Trunk 200 OK · PSTN FXO ${pstn.status}`,
        highlight: 'text-green-400',
      },
      { label: 'Kanal Ekstensi Aktif', value: `${activeCount} / 3 Ekstensi aktif` }
    );
  } else if (phone) {
    const rtpActive = phone.status === PhoneStatus.CONNECTED || phone.status === PhoneStatus.ON_HOLD;
    rows.push(
      { label: 'Ekstensi & Peran', value: `Ext ${phone.id} (${phone.role})` },
      { label: 'IP Address Lokal', value: phone.ipAddress },
      { label: 'MAC Address', value: phone.macAddress },
      { label: 'Port SIP', value: `${phone.sipPort} / UDP` },
      {
        label: 'Port RTP Aktif',
        value: rtpActive ? `${phone.rtpPort} / UDP (Streaming)` : `${phone.rtpPort} / UDP (Standby)`,
        highlight: rtpActive ? 'text-green-400' : undefined,
      },
      { label: 'Codec Audio', value: impairment.codec },
      {
        label: 'Status Registrasi',
        value: `SIP 200 OK Registered · ${phone.status}`,
        highlight: phone.isBusyDnd ? 'text-red-400' : 'text-cyan-300',
      },
      { label: 'Port Fisik Switch', value: phone.portLabel }
    );
  }

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-[#0C1322]/95 backdrop-blur-md border-l border-slate-700 shadow-2xl flex flex-col">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800 bg-[#090F1B]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
            {deviceId === 'monitor' ? (
              <Monitor className="w-4 h-4 text-cyan-400" />
            ) : deviceId === 'pabx' ? (
              <Server className="w-4 h-4 text-cyan-400" />
            ) : (
              <Phone className="w-4 h-4 text-cyan-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-white truncate">{title}</div>
            <div className="text-xs text-slate-400 truncate">{subtitle}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          aria-label="Tutup Device Inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-cyan-950/30 border-b border-slate-800 flex items-center gap-2 text-xs text-cyan-200">
        <Info className="w-4 h-4 text-cyan-400 shrink-0" />
        <span>Inspeksi berjalan paralel tanpa memutus panggilan aktif.</span>
      </div>

      <div className="flex-1 p-4 space-y-2.5 overflow-y-auto lab-scroll">
        {rows.map((row) => (
          <div
            key={row.label}
            className="rounded-xl bg-[#090E18] border border-slate-800 px-3.5 py-2.5"
          >
            <div className="text-[11px] text-slate-400">{row.label}</div>
            <div className={`font-mono text-xs font-semibold mt-0.5 ${row.highlight ?? 'text-slate-100'}`}>
              {row.value}
            </div>
          </div>
        ))}

        {/* Interactive Internal Component Self-Tests for Phones */}
        {isPhone && phone && (
          <div className="rounded-xl bg-[#090E18] border border-slate-800 p-3 space-y-2 mt-2">
            <div className="font-display text-xs font-bold text-slate-200">
              Simulasi Komponen Internal Telepon
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  telephonyAudio.playDtmf('5');
                  setTestNote(`DTMF Generator Ext ${phone.id} aktif (770Hz + 1336Hz).`);
                }}
                className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[11px] font-mono inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                Uji DTMF
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleHandset(phone.id);
                  setTestNote(`Hook-Switch Ext ${phone.id} di-toggle.`);
                }}
                className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-green-300 text-[11px] font-mono cursor-pointer"
              >
                {phone.handsetLifted ? 'Turunkan Gagang' : 'Angkat Gagang'}
              </button>
            </div>
            {testNote && (
              <div className="text-[11px] font-mono text-emerald-300 pt-1">{testNote}</div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-800 bg-[#090F1B] flex items-center gap-2">
        {deviceId === 'pabx' && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPabxModal();
            }}
            className="flex-1 py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
          >
            Buka Modul Internal PABX
          </button>
        )}
        {deviceId === 'monitor' && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMonitorZoom();
            }}
            className="flex-1 py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
          >
            Buka Monitor Zoom Mode
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
        >
          Tutup
        </button>
      </div>
    </div>
  );
};
