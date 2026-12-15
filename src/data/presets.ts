import { AiScenarioResponse, ExtensionId, ExtensionState, IvrConfig, PhoneStatus } from '../types/telephony';

export const INITIAL_IVR_CONFIG: IvrConfig = {
  greeting:
    'Selamat datang di Lab Telekomunikasi. Tekan 1 untuk Operator, Tekan 2 untuk Tech Support, Tekan 3 untuk Finance.',
  routes: {
    '1': '101',
    '2': '102',
    '3': '103',
  },
  outboundPrefix: '9',
};

export const INITIAL_EXTENSIONS: Record<ExtensionId, ExtensionState> = {
  '101': {
    id: '101',
    name: 'Pesawat Telepon IP 1',
    role: 'Operator / Receptionist',
    ipAddress: '192.168.10.101',
    macAddress: '00:1B:63:84:45:E1',
    sipPort: 5060,
    rtpPort: 16384,
    portLabel: 'FXS 1 / LAN P1',
    status: PhoneStatus.IDLE,
    handsetLifted: false,
    dialBuffer: '',
    remoteParty: null,
    callDirection: null,
    callViaIvr: false,
    callStartedAt: null,
    isBusyDnd: false,
    forwardOnBusyTo: null,
    transferTargetMode: false,
  },
  '102': {
    id: '102',
    name: 'Pesawat Telepon IP 2',
    role: 'Tech Support',
    ipAddress: '192.168.10.102',
    macAddress: '00:1B:63:84:45:E2',
    sipPort: 5060,
    rtpPort: 16386,
    portLabel: 'FXS 2 / LAN P2',
    status: PhoneStatus.IDLE,
    handsetLifted: false,
    dialBuffer: '',
    remoteParty: null,
    callDirection: null,
    callViaIvr: false,
    callStartedAt: null,
    isBusyDnd: false,
    forwardOnBusyTo: '103',
    transferTargetMode: false,
  },
  '103': {
    id: '103',
    name: 'Pesawat Telepon IP 3',
    role: 'Finance / Executive',
    ipAddress: '192.168.10.103',
    macAddress: '00:1B:63:84:45:E3',
    sipPort: 5060,
    rtpPort: 16388,
    portLabel: 'FXS 3 / LAN P3',
    status: PhoneStatus.IDLE,
    handsetLifted: false,
    dialBuffer: '',
    remoteParty: null,
    callDirection: null,
    callViaIvr: false,
    callStartedAt: null,
    isBusyDnd: false,
    forwardOnBusyTo: null,
    transferTargetMode: false,
  },
};

export interface PresetScenario {
  id: string;
  label: string;
  shortTag: string;
  scenario: AiScenarioResponse;
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'internal-101-102',
    label: 'Panggilan Internal: Ext 101 -> Ext 102',
    shortTag: 'Internal SIP',
    scenario: {
      title: 'Panggilan Internal: Ext 101 -> Ext 102',
      summary:
        'Operator (Ext 101) mengangkat handset (OFF-HOOK), menekan DTMF 102, PABX merutekan SIP INVITE ke Tech Support (Ext 102), dan panggilan tersambung penuh (200 OK + RTP Voice).',
      steps: [
        {
          delayMs: 250,
          action: 'reset_lab',
          logMessage: 'Menyiapkan jalur ekstensi lab ke kondisi IDLE.',
        },
        {
          delayMs: 650,
          action: 'off_hook',
          ext: '101',
          logMessage: 'Ext 101 mengangkat handset (OFF-HOOK) — Dial Tone 350/440 Hz aktif.',
        },
        {
          delayMs: 800,
          action: 'dial',
          ext: '101',
          digits: '102',
          logMessage: 'Ext 101 men-dial nomor tujuan 102 via DTMF.',
        },
        {
          delayMs: 700,
          action: 'call',
          ext: '101',
          target: '102',
          logMessage: 'PABX Core mengirim SIP INVITE ke Ext 102 (Tech Support).',
        },
        {
          delayMs: 1400,
          action: 'answer',
          ext: '102',
          logMessage: 'Ext 102 mengangkat handset — 200 OK diterima, jalur suara RTP aktif.',
        },
      ],
    },
  },
  {
    id: 'pstn-ivr-menu',
    label: 'Panggilan Masuk Luar (PSTN) -> Masuk ke menu IVR (Tekan 1 untuk Operator, Tekan 2 untuk Support)',
    shortTag: 'PSTN + IVR',
    scenario: {
      title: 'Panggilan Masuk PSTN -> Auto-Attendant IVR',
      summary:
        'Panggilan masuk dari jalur trunk PSTN luar (+62-21-555-0199) diterima oleh PABX IVR Engine, lalu pemanggil memilih DTMF 2 sehingga Ext 102 (Tech Support) berdering ("Incoming Call via IVR"). Klik gagang Ext 102 untuk menjawab!',
      steps: [
        {
          delayMs: 250,
          action: 'reset_lab',
          logMessage: 'Menginisialisasi trunk PSTN FXO dan mesin IVR PABX.',
        },
        {
          delayMs: 700,
          action: 'pstn_incoming',
          target: 'IVR',
          logMessage: 'Panggilan masuk PSTN (+62-21-555-0199) masuk ke port FXO -> Menu IVR aktif.',
        },
        {
          delayMs: 1900,
          action: 'ivr_press',
          digits: '2',
          logMessage:
            'Pemanggil PSTN menekan DTMF "2" -> Ext 102 berdering ("Incoming Call via IVR"). Klik gagang Ext 102 untuk menjawab!',
        },
      ],
    },
  },
  {
    id: 'call-forwarding-busy',
    label: 'Simulasi Call Forwarding saat Sibuk',
    shortTag: 'CFB Routing',
    scenario: {
      title: 'Simulasi Call Forwarding saat Sibuk (Ext 102 -> Ext 103)',
      summary:
        'Ext 102 dalam status Sibuk (486 Busy Here) dengan aturan Call Forwarding on Busy menuju Ext 103. Saat Ext 101 memanggil 102, PABX otomatis mengalihkan panggilan (302 Moved Temporarily) ke Ext 103 (Finance / Executive).',
      steps: [
        {
          delayMs: 250,
          action: 'reset_lab',
          logMessage: 'Mengatur ulang status ekstensi untuk simulasi Call Forwarding.',
        },
        {
          delayMs: 600,
          action: 'set_forwarding',
          ext: '102',
          target: '103',
          enabled: true,
          logMessage: 'Aturan PABX CFB diaktifkan: jika Ext 102 sibuk, teruskan ke Ext 103.',
        },
        {
          delayMs: 600,
          action: 'set_busy',
          ext: '102',
          enabled: true,
          logMessage: 'Ext 102 diatur ke mode SIBUK / DND.',
        },
        {
          delayMs: 750,
          action: 'off_hook',
          ext: '101',
          logMessage: 'Ext 101 mengangkat handset untuk memanggil Tech Support (102).',
        },
        {
          delayMs: 750,
          action: 'dial',
          ext: '101',
          digits: '102',
          logMessage: 'Ext 101 menekan digit 102.',
        },
        {
          delayMs: 800,
          action: 'call',
          ext: '101',
          target: '102',
          logMessage: 'PABX mendeteksi Ext 102 SIBUK (486 Busy) -> mengalihkan ke Ext 103.',
        },
        {
          delayMs: 1400,
          action: 'answer',
          ext: '103',
          logMessage: 'Ext 103 (Finance) menjawab panggilan terusan dari Ext 101.',
        },
      ],
    },
  },
  {
    id: 'network-impairment',
    label: 'Simulasi Gangguan Jaringan (Jitter, Delay, Packet Loss)',
    shortTag: 'QoS Impairment',
    scenario: {
      title: 'Simulasi Gangguan Jaringan VoIP (Jitter, Delay, Packet Loss)',
      summary:
        'Menginjeksikan degradasi QoS pada VoIP Gateway (Jitter 68 ms, Delay 240 ms, Packet Loss 12%) saat panggilan aktif berlangsung antara Ext 101 dan Ext 103, menurunkan skor MOS dan memicu peringatan SIP/RTP.',
      steps: [
        {
          delayMs: 250,
          action: 'reset_lab',
          logMessage: 'Menyiapkan sesi panggilan baseline sebelum injeksi gangguan jaringan.',
        },
        {
          delayMs: 600,
          action: 'off_hook',
          ext: '101',
          logMessage: 'Ext 101 mengangkat handset.',
        },
        {
          delayMs: 700,
          action: 'dial',
          ext: '101',
          digits: '103',
          logMessage: 'Ext 101 men-dial 103 (Finance / Executive).',
        },
        {
          delayMs: 700,
          action: 'call',
          ext: '101',
          target: '103',
          logMessage: 'SIP INVITE dikirim ke Ext 103.',
        },
        {
          delayMs: 1000,
          action: 'answer',
          ext: '103',
          logMessage: 'Panggilan tersambung dengan kualitas awal nominal (MOS 4.3).',
        },
        {
          delayMs: 1100,
          action: 'set_impairment',
          jitterMs: 68,
          delayPacketMs: 240,
          packetLossPct: 12,
          logMessage:
            'Peringatan QoS: Gangguan jaringan diinjeksi (Jitter 68ms, Delay 240ms, Packet Loss 12%).',
        },
      ],
    },
  },
];
