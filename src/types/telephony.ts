export type ExtensionId = '101' | '102' | '103';

export type DeviceId = 'monitor' | 'pabx' | ExtensionId;

export enum PhoneStatus {
  IDLE = 'IDLE',
  OFF_HOOK = 'OFF-HOOK',
  DIALING = 'DIALING',
  RINGING_OUT = 'CALLING',
  RINGING_IN = 'RINGING',
  CONNECTED = 'CONNECTED',
  ON_HOLD = 'ON HOLD',
  BUSY = 'BUSY',
}

export type CodecType = 'G.711 u-Law' | 'G.729' | 'Opus 48k';

export interface ExtensionState {
  id: ExtensionId;
  name: string;
  role: string;
  ipAddress: string;
  macAddress: string;
  sipPort: number;
  rtpPort: number;
  portLabel: string;
  status: PhoneStatus;
  handsetLifted: boolean;
  dialBuffer: string;
  remoteParty: string | null;
  callDirection: 'inbound' | 'outbound' | null;
  callViaIvr?: boolean;
  callStartedAt: number | null;
  isBusyDnd: boolean;
  forwardOnBusyTo: ExtensionId | null;
  transferTargetMode: boolean;
}

export interface PstnLineState {
  status: 'IDLE' | 'DIALING_IN' | 'IVR_MENU' | 'CONNECTED' | 'ENDED';
  callerNumber: string;
  ivrPromptText: string;
  selectedOption: string | null;
  routedExtension: ExtensionId | null;
}

export interface IvrConfig {
  greeting: string;
  routes: {
    '1': ExtensionId;
    '2': ExtensionId;
    '3': ExtensionId;
  };
  outboundPrefix: string;
}

export interface NetworkImpairment {
  jitterMs: number;
  delayMs: number;
  packetLossPct: number;
  codec: CodecType;
}

export interface SipLogEntry {
  id: string;
  timestamp: string;
  direction: string;
  method: string;
  detail: string;
  level: 'info' | 'signal' | 'success' | 'warning' | 'error';
}

export interface ScenarioStep {
  delayMs: number;
  action:
    | 'reset_lab'
    | 'off_hook'
    | 'dial'
    | 'call'
    | 'answer'
    | 'hold'
    | 'resume'
    | 'transfer'
    | 'hangup'
    | 'pstn_incoming'
    | 'ivr_press'
    | 'set_busy'
    | 'set_forwarding'
    | 'set_impairment'
    | 'reset_impairment'
    | 'note';
  ext?: string;
  target?: string;
  digits?: string;
  enabled?: boolean;
  jitterMs?: number;
  delayPacketMs?: number;
  packetLossPct?: number;
  logMessage: string;
}

export interface AiScenarioResponse {
  title: string;
  summary: string;
  steps: ScenarioStep[];
}

export interface ActiveLinkFlow {
  id: string;
  from: 'PSTN' | 'IVR' | ExtensionId;
  to: 'IVR' | ExtensionId;
  kind: 'signaling' | 'voice' | 'hold' | 'forwarded' | 'degraded';
  label: string;
}
