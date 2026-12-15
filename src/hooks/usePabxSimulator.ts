import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { telephonyAudio } from '../audio/telephonyAudio';
import { INITIAL_EXTENSIONS, INITIAL_IVR_CONFIG } from '../data/presets';
import {
  ActiveLinkFlow,
  AiScenarioResponse,
  ExtensionId,
  ExtensionState,
  IvrConfig,
  NetworkImpairment,
  PhoneStatus,
  PstnLineState,
  SipLogEntry,
} from '../types/telephony';

const VALID_EXTENSIONS: ExtensionId[] = ['101', '102', '103'];

function isExtensionId(val: string | undefined | null): val is ExtensionId {
  return val === '101' || val === '102' || val === '103';
}

function nowTime(): string {
  const d = new Date();
  return d.toLocaleTimeString('en-GB', { hour12: false });
}

export function calculateMos(imp: NetworkImpairment): number {
  const codecBase =
    imp.codec === 'Opus 48k'
      ? 4.42
      : imp.codec === 'G.711 u-Law'
      ? 4.28
      : 4.04; // G.729
  const delayPenalty = Math.max(0, (imp.delayMs - 20) * 0.0022);
  const jitterPenalty = imp.jitterMs * 0.0085;
  const lossPenalty = imp.packetLossPct * 0.095;
  const score = Math.max(1.05, Math.min(4.5, codecBase - delayPenalty - jitterPenalty - lossPenalty));
  return Number(score.toFixed(2));
}

export function usePabxSimulator() {
  const [extensions, setExtensions] = useState<Record<ExtensionId, ExtensionState>>(
    () => structuredClone(INITIAL_EXTENSIONS)
  );
  const [ivrConfig, setIvrConfig] = useState<IvrConfig>(() => structuredClone(INITIAL_IVR_CONFIG));
  const [pstn, setPstn] = useState<PstnLineState>({
    status: 'IDLE',
    callerNumber: '+62-21-555-0199',
    ivrPromptText: '',
    selectedOption: null,
    routedExtension: null,
  });
  const [impairment, setImpairment] = useState<NetworkImpairment>({
    jitterMs: 4,
    delayMs: 14,
    packetLossPct: 0,
    codec: 'G.711 u-Law',
  });
  const [sipLogs, setSipLogs] = useState<SipLogEntry[]>([
    {
      id: 'init-1',
      timestamp: nowTime(),
      direction: 'PABX -> ALL',
      method: 'REGISTER 200 OK',
      detail: 'Ext 101 (Operator), Ext 102 (Support), Ext 103 (Finance) terdaftar di SIP Core.',
      level: 'success',
    },
    {
      id: 'init-2',
      timestamp: nowTime(),
      direction: 'PSTN <-> PABX',
      method: 'FXO TRUNK UP',
      detail: 'Port PSTN FXO & SIP Trunk UDP:5060 aktif dalam kondisi nominal.',
      level: 'info',
    },
  ]);

  const [selectedPhone, setSelectedPhone] = useState<ExtensionId>('101');
  const [muted, setMuted] = useState(false);
  const [activeScenarioTitle, setActiveScenarioTitle] = useState<string | null>(null);
  const [activeScenarioSummary, setActiveScenarioSummary] = useState<string | null>(null);
  const [scenarioRunning, setScenarioRunning] = useState(false);
  const [scenarioStepIndex, setScenarioStepIndex] = useState(0);
  const [scenarioTotalSteps, setScenarioTotalSteps] = useState(0);
  const [activeStepNote, setActiveStepNote] = useState<string | null>(null);

  const extensionsRef = useRef(extensions);
  extensionsRef.current = extensions;

  const pstnRef = useRef(pstn);
  pstnRef.current = pstn;

  const ivrConfigRef = useRef(ivrConfig);
  ivrConfigRef.current = ivrConfig;

  const scenarioTimersRef = useRef<number[]>([]);

  const addLog = useCallback(
    (
      direction: string,
      method: string,
      detail: string,
      level: SipLogEntry['level'] = 'info'
    ) => {
      setSipLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: nowTime(),
          direction,
          method,
          detail,
          level,
        },
        ...prev.slice(0, 89),
      ]);
    },
    []
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      telephonyAudio.setMuted(next);
      return next;
    });
  }, []);

  const stopScenario = useCallback(() => {
    scenarioTimersRef.current.forEach((t) => window.clearTimeout(t));
    scenarioTimersRef.current = [];
    setScenarioRunning(false);
  }, []);

  const resetLab = useCallback(
    (keepLogs = false) => {
      stopScenario();
      telephonyAudio.stopContinuousTone();
      setExtensions(structuredClone(INITIAL_EXTENSIONS));
      setPstn({
        status: 'IDLE',
        callerNumber: '+62-21-555-0199',
        ivrPromptText: '',
        selectedOption: null,
        routedExtension: null,
      });
      setImpairment({
        jitterMs: 4,
        delayMs: 14,
        packetLossPct: 0,
        codec: 'G.711 u-Law',
      });
      setActiveScenarioTitle(null);
      setActiveScenarioSummary(null);
      setActiveStepNote(null);
      setScenarioStepIndex(0);
      setScenarioTotalSteps(0);
      if (!keepLogs) {
        addLog('PABX CORE', 'SYSTEM RESET', 'Semua ekstensi, trunk PSTN, dan QoS direset ke kondisi IDLE.', 'info');
      }
    },
    [addLog, stopScenario]
  );

  useEffect(() => {
    return () => {
      scenarioTimersRef.current.forEach((t) => window.clearTimeout(t));
      telephonyAudio.stopContinuousTone();
    };
  }, []);

  const updateIvrConfig = useCallback(
    (patch: Partial<IvrConfig>) => {
      setIvrConfig((prev) => ({
        ...prev,
        ...patch,
        routes: patch.routes ? { ...prev.routes, ...patch.routes } : prev.routes,
      }));
      addLog('PABX ROUTING', 'DIALPLAN UPDATED', 'Konfigurasi Routing Table / IVR diperbarui.', 'info');
    },
    [addLog]
  );

  const hangUp = useCallback(
    (extId: ExtensionId) => {
      const current = extensionsRef.current[extId];
      const remote = current.remoteParty;
      telephonyAudio.stopContinuousTone();

      setExtensions((prev) => {
        const next = { ...prev };
        next[extId] = {
          ...prev[extId],
          handsetLifted: false,
          status: prev[extId].isBusyDnd ? PhoneStatus.BUSY : PhoneStatus.IDLE,
          dialBuffer: '',
          remoteParty: null,
          callDirection: null,
          callViaIvr: false,
          callStartedAt: null,
          transferTargetMode: false,
        };

        if (isExtensionId(remote) && prev[remote].remoteParty === extId) {
          next[remote] = {
            ...prev[remote],
            handsetLifted: false,
            status: prev[remote].isBusyDnd ? PhoneStatus.BUSY : PhoneStatus.IDLE,
            dialBuffer: '',
            remoteParty: null,
            callDirection: null,
            callViaIvr: false,
            callStartedAt: null,
            transferTargetMode: false,
          };
        }
        return next;
      });

      if (remote === 'PSTN') {
        setPstn((prev) => ({
          ...prev,
          status: 'IDLE',
          ivrPromptText: '',
          selectedOption: null,
          routedExtension: null,
        }));
        addLog(`Ext ${extId} -> PSTN`, 'BYE / FXO DISC', `Panggilan eksternal PSTN diputus oleh Ext ${extId}.`, 'info');
      } else if (isExtensionId(remote)) {
        addLog(`Ext ${extId} -> Ext ${remote}`, 'SIP BYE', `Sesi panggilan Ext ${extId} <-> Ext ${remote} diakhiri (ON-HOOK).`, 'info');
      } else {
        addLog(`Ext ${extId}`, 'ON-HOOK', `Handset Ext ${extId} diletakkan kembali.`, 'info');
      }
    },
    [addLog]
  );

  const answerCall = useCallback(
    (extId: ExtensionId) => {
      const target = extensionsRef.current[extId];
      if (target.status !== PhoneStatus.RINGING_IN) return;

      const remote = target.remoteParty;
      telephonyAudio.playConnectChime();
      const started = Date.now();

      setExtensions((prev) => {
        const next = { ...prev };
        next[extId] = {
          ...prev[extId],
          handsetLifted: true,
          status: PhoneStatus.CONNECTED,
          callStartedAt: started,
        };
        if (isExtensionId(remote)) {
          next[remote] = {
            ...prev[remote],
            handsetLifted: true,
            status: PhoneStatus.CONNECTED,
            callStartedAt: started,
          };
        }
        return next;
      });

      if (remote === 'PSTN') {
        setPstn((prev) => ({
          ...prev,
          status: 'CONNECTED',
          routedExtension: extId,
        }));
        addLog(`PSTN <-> Ext ${extId}`, '200 OK + ACK', `Panggilan PSTN terhubung dengan Ext ${extId} (${target.role}).`, 'success');
      } else if (isExtensionId(remote)) {
        addLog(`Ext ${extId} -> Ext ${remote}`, '200 OK + RTP', `Panggilan tersambung: Ext ${remote} <-> Ext ${extId}.`, 'success');
      }
    },
    [addLog]
  );

  const completeTransfer = useCallback(
    (fromExt: ExtensionId, targetInput: string) => {
      const initiator = extensionsRef.current[fromExt];
      const peer = initiator.remoteParty;

      if (!isExtensionId(targetInput) || targetInput === fromExt || targetInput === peer) {
        telephonyAudio.playBusyTone();
        addLog(`Ext ${fromExt} -> PABX`, 'REFER 404/486', `Target transfer "${targetInput}" tidak valid.`, 'error');
        setExtensions((prev) => ({
          ...prev,
          [fromExt]: { ...prev[fromExt], transferTargetMode: false, dialBuffer: '' },
        }));
        return;
      }

      const targetState = extensionsRef.current[targetInput];
      if (targetState.isBusyDnd || targetState.status !== PhoneStatus.IDLE) {
        telephonyAudio.playBusyTone();
        addLog(`PABX -> Ext ${fromExt}`, '486 Busy Here', `Ext ${targetInput} sedang sibuk, transfer dibatalkan.`, 'warning');
        setExtensions((prev) => ({
          ...prev,
          [fromExt]: { ...prev[fromExt], transferTargetMode: false, dialBuffer: '' },
        }));
        return;
      }

      telephonyAudio.playIncomingRing();

      setExtensions((prev) => {
        const next = { ...prev };
        next[fromExt] = {
          ...prev[fromExt],
          handsetLifted: false,
          status: prev[fromExt].isBusyDnd ? PhoneStatus.BUSY : PhoneStatus.IDLE,
          dialBuffer: '',
          remoteParty: null,
          callDirection: null,
          callViaIvr: false,
          callStartedAt: null,
          transferTargetMode: false,
        };

        if (isExtensionId(peer)) {
          next[peer] = {
            ...prev[peer],
            status: PhoneStatus.RINGING_OUT,
            remoteParty: targetInput,
            callStartedAt: null,
          };
          next[targetInput] = {
            ...prev[targetInput],
            status: PhoneStatus.RINGING_IN,
            remoteParty: peer,
            callDirection: 'inbound',
            callViaIvr: false,
            callStartedAt: null,
          };
        } else if (peer === 'PSTN') {
          next[targetInput] = {
            ...prev[targetInput],
            status: PhoneStatus.RINGING_IN,
            remoteParty: 'PSTN',
            callDirection: 'inbound',
            callViaIvr: false,
            callStartedAt: null,
          };
        }
        return next;
      });

      if (peer === 'PSTN') {
        setPstn((prev) => ({
          ...prev,
          status: 'DIALING_IN',
          routedExtension: targetInput,
        }));
      }

      addLog(
        `Ext ${fromExt} -> PABX -> Ext ${targetInput}`,
        'SIP REFER (Transfer)',
        `Ext ${fromExt} mentransfer ${peer === 'PSTN' ? 'pemanggil PSTN' : `Ext ${peer}`} ke Ext ${targetInput}.`,
        'signal'
      );
    },
    [addLog]
  );

  const initiateCall = useCallback(
    (callerId: ExtensionId, explicitTarget?: string) => {
      const caller = extensionsRef.current[callerId];
      const rawTarget = (explicitTarget ?? caller.dialBuffer).trim();

      if (caller.transferTargetMode) {
        completeTransfer(callerId, rawTarget);
        return;
      }

      if (!rawTarget) {
        telephonyAudio.playBusyTone();
        addLog(`Ext ${callerId}`, 'DIAL ERROR', 'Masukkan nomor ekstensi tujuan (101, 102, atau 103).', 'warning');
        return;
      }

      if (!isExtensionId(rawTarget)) {
        telephonyAudio.playBusyTone();
        addLog(`Ext ${callerId} -> PABX`, '404 Not Found', `Ekstensi ${rawTarget} tidak terdaftar di PABX.`, 'error');
        return;
      }

      if (rawTarget === callerId) {
        telephonyAudio.playBusyTone();
        addLog(`Ext ${callerId} -> PABX`, '482 Loop Detected', `Tidak dapat memanggil ekstensi sendiri (${callerId}).`, 'warning');
        return;
      }

      let finalTarget: ExtensionId = rawTarget;
      let targetState = extensionsRef.current[finalTarget];

      addLog(`Ext ${callerId} -> PABX`, 'SIP INVITE', `INVITE sip:${rawTarget}@pabx.lab SIP/2.0`, 'signal');

      const targetOccupied = targetState.isBusyDnd || targetState.status !== PhoneStatus.IDLE;
      if (targetOccupied) {
        const fwdTo = targetState.forwardOnBusyTo;
        if (fwdTo && fwdTo !== callerId && !extensionsRef.current[fwdTo].isBusyDnd && extensionsRef.current[fwdTo].status === PhoneStatus.IDLE) {
          addLog(
            `PABX -> Ext ${callerId}`,
            '302 Moved (CFB)',
            `Ext ${rawTarget} sibuk — Call Forwarding on Busy mengalihkan panggilan ke Ext ${fwdTo}.`,
            'warning'
          );
          finalTarget = fwdTo;
          targetState = extensionsRef.current[fwdTo];
        } else {
          telephonyAudio.playBusyTone();
          addLog(`PABX -> Ext ${callerId}`, '486 Busy Here', `Ext ${rawTarget} sedang sibuk / DND aktif.`, 'error');
          setExtensions((prev) => ({
            ...prev,
            [callerId]: {
              ...prev[callerId],
              status: PhoneStatus.BUSY,
              dialBuffer: rawTarget,
            },
          }));
          return;
        }
      }

      telephonyAudio.playRingback();
      window.setTimeout(() => {
        if (extensionsRef.current[finalTarget]?.status === PhoneStatus.RINGING_IN) {
          telephonyAudio.playIncomingRing();
        }
      }, 350);

      setExtensions((prev) => ({
        ...prev,
        [callerId]: {
          ...prev[callerId],
          handsetLifted: true,
          status: PhoneStatus.RINGING_OUT,
          dialBuffer: finalTarget,
          remoteParty: finalTarget,
          callDirection: 'outbound',
          callViaIvr: false,
        },
        [finalTarget]: {
          ...prev[finalTarget],
          status: PhoneStatus.RINGING_IN,
          remoteParty: callerId,
          callDirection: 'inbound',
          callViaIvr: false,
        },
      }));

      addLog(
        `PABX -> Ext ${finalTarget}`,
        '180 Ringing',
        `Ext ${finalTarget} (${targetState.role}) berdering menerima panggilan dari Ext ${callerId}.`,
        'signal'
      );
    },
    [addLog, completeTransfer]
  );

  const toggleHandset = useCallback(
    (extId: ExtensionId) => {
      setSelectedPhone(extId);
      const phone = extensionsRef.current[extId];

      if (phone.status === PhoneStatus.RINGING_IN) {
        answerCall(extId);
        return;
      }

      if (phone.handsetLifted) {
        hangUp(extId);
        return;
      }

      telephonyAudio.playDialTone();
      setExtensions((prev) => ({
        ...prev,
        [extId]: {
          ...prev[extId],
          handsetLifted: true,
          status: PhoneStatus.OFF_HOOK,
          dialBuffer: '',
          transferTargetMode: false,
        },
      }));
      addLog(`Ext ${extId} -> PABX`, 'OFF-HOOK', `Handset Ext ${extId} diangkat — Nada dial tone aktif.`, 'info');
    },
    [addLog, answerCall, hangUp]
  );

  const pressDigit = useCallback(
    (extId: ExtensionId, digit: string) => {
      setSelectedPhone(extId);
      telephonyAudio.playDtmf(digit);
      const phone = extensionsRef.current[extId];

      if (phone.status === PhoneStatus.IDLE || phone.status === PhoneStatus.BUSY) {
        telephonyAudio.stopContinuousTone();
        setExtensions((prev) => ({
          ...prev,
          [extId]: {
            ...prev[extId],
            handsetLifted: true,
            status: PhoneStatus.DIALING,
            dialBuffer: digit,
          },
        }));
        addLog(`Ext ${extId}`, 'OFF-HOOK + DTMF', `Handset diangkat otomatis & digit "${digit}" ditekan.`, 'info');
        return;
      }

      if (phone.status === PhoneStatus.OFF_HOOK || phone.status === PhoneStatus.DIALING) {
        telephonyAudio.stopContinuousTone();
        setExtensions((prev) => ({
          ...prev,
          [extId]: {
            ...prev[extId],
            status: PhoneStatus.DIALING,
            dialBuffer: (prev[extId].dialBuffer + digit).slice(0, 6),
          },
        }));
        return;
      }

      if (phone.transferTargetMode) {
        setExtensions((prev) => ({
          ...prev,
          [extId]: {
            ...prev[extId],
            dialBuffer: (prev[extId].dialBuffer + digit).slice(0, 3),
          },
        }));
        return;
      }

      if (phone.status === PhoneStatus.CONNECTED) {
        addLog(`Ext ${extId} -> PABX`, 'SIP INFO (DTMF)', `Sinyal DTMF in-band "${digit}" dikirim.`, 'info');
      }
    },
    [addLog]
  );

  const clearDialDigit = useCallback((extId: ExtensionId) => {
    setExtensions((prev) => ({
      ...prev,
      [extId]: {
        ...prev[extId],
        dialBuffer: prev[extId].dialBuffer.slice(0, -1),
      },
    }));
  }, []);

  const toggleHold = useCallback(
    (extId: ExtensionId) => {
      const phone = extensionsRef.current[extId];
      if (phone.status === PhoneStatus.CONNECTED) {
        setExtensions((prev) => ({
          ...prev,
          [extId]: { ...prev[extId], status: PhoneStatus.ON_HOLD },
        }));
        addLog(`Ext ${extId} -> PABX`, 'RE-INVITE (HOLD)', `Ext ${extId} menahan panggilan (Music on Hold aktif).`, 'warning');
      } else if (phone.status === PhoneStatus.ON_HOLD) {
        setExtensions((prev) => ({
          ...prev,
          [extId]: { ...prev[extId], status: PhoneStatus.CONNECTED },
        }));
        addLog(`Ext ${extId} -> PABX`, 'RE-INVITE (RESUME)', `Ext ${extId} melanjutkan sesi panggilan aktif.`, 'success');
      }
    },
    [addLog]
  );

  const toggleTransferMode = useCallback(
    (extId: ExtensionId) => {
      const phone = extensionsRef.current[extId];
      if (phone.status !== PhoneStatus.CONNECTED && phone.status !== PhoneStatus.ON_HOLD) return;

      if (phone.transferTargetMode && phone.dialBuffer.length >= 3) {
        completeTransfer(extId, phone.dialBuffer);
        return;
      }

      setExtensions((prev) => ({
        ...prev,
        [extId]: {
          ...prev[extId],
          transferTargetMode: !prev[extId].transferTargetMode,
          dialBuffer: '',
        },
      }));
    },
    [completeTransfer]
  );

  const toggleBusyDnd = useCallback(
    (extId: ExtensionId, explicit?: boolean) => {
      setExtensions((prev) => {
        const current = prev[extId];
        const nextBusy = explicit ?? !current.isBusyDnd;
        const canChangeStatus = current.status === PhoneStatus.IDLE || current.status === PhoneStatus.BUSY;
        return {
          ...prev,
          [extId]: {
            ...current,
            isBusyDnd: nextBusy,
            status: canChangeStatus ? (nextBusy ? PhoneStatus.BUSY : PhoneStatus.IDLE) : current.status,
          },
        };
      });
      const label = explicit === undefined ? 'DND / Sibuk di-toggle' : explicit ? 'DND / Sibuk DIAKTIFKAN' : 'DND / Sibuk DIMATIKAN';
      addLog(`Ext ${extId} Config`, 'STATUS UPDATE', `Ext ${extId}: ${label}.`, 'info');
    },
    [addLog]
  );

  const setForwardingRule = useCallback(
    (extId: ExtensionId, forwardTo: ExtensionId | null) => {
      setExtensions((prev) => ({
        ...prev,
        [extId]: {
          ...prev[extId],
          forwardOnBusyTo: forwardTo,
        },
      }));
      addLog(
        `PABX Routing`,
        'CFB RULE SET',
        forwardTo
          ? `Call Forwarding on Busy untuk Ext ${extId} diarahkan ke Ext ${forwardTo}.`
          : `Call Forwarding on Busy untuk Ext ${extId} dinonaktifkan.`,
        'info'
      );
    },
    [addLog]
  );

  const triggerPstnIncoming = useCallback(
    (target: 'IVR' | ExtensionId = 'IVR') => {
      telephonyAudio.playConnectChime();
      if (target === 'IVR') {
        const promptText = ivrConfigRef.current.greeting;
        setPstn({
          status: 'IVR_MENU',
          callerNumber: '+62-21-555-0199',
          ivrPromptText: promptText,
          selectedOption: null,
          routedExtension: null,
        });
        telephonyAudio.speakIvr(promptText);
        addLog(
          'PSTN -> PABX IVR',
          'FXO RING / IVR',
          'Panggilan masuk eksternal (+62-21-555-0199) diterima Auto-Attendant IVR.',
          'signal'
        );
      } else {
        let finalTarget = target;
        const tState = extensionsRef.current[target];
        if ((tState.isBusyDnd || tState.status !== PhoneStatus.IDLE) && tState.forwardOnBusyTo) {
          finalTarget = tState.forwardOnBusyTo;
          addLog('PABX IVR', '302 Moved (CFB)', `Ext ${target} sibuk, panggilan PSTN diteruskan ke Ext ${finalTarget}.`, 'warning');
        }
        telephonyAudio.playIncomingRing();
        setPstn({
          status: 'DIALING_IN',
          callerNumber: '+62-21-555-0199',
          ivrPromptText: '',
          selectedOption: null,
          routedExtension: finalTarget,
        });
        setExtensions((prev) => ({
          ...prev,
          [finalTarget]: {
            ...prev[finalTarget],
            status: PhoneStatus.RINGING_IN,
            remoteParty: 'PSTN',
            callDirection: 'inbound',
            callViaIvr: false,
          },
        }));
        addLog(`PSTN -> Ext ${finalTarget}`, '180 Ringing', `Panggilan masuk PSTN berdering di Ext ${finalTarget}.`, 'signal');
      }
    },
    [addLog]
  );

  const pressIvrOption = useCallback(
    (digit: '1' | '2' | '3') => {
      telephonyAudio.playDtmf(digit);
      let targetExt = ivrConfigRef.current.routes[digit];
      const tState = extensionsRef.current[targetExt];

      if (tState.isBusyDnd || tState.status !== PhoneStatus.IDLE) {
        if (tState.forwardOnBusyTo && !extensionsRef.current[tState.forwardOnBusyTo].isBusyDnd) {
          addLog(
            'PABX IVR',
            '302 Moved (CFB)',
            `Pemanggil tekan ${digit} -> Ext ${targetExt} sibuk, diteruskan ke Ext ${tState.forwardOnBusyTo}.`,
            'warning'
          );
          targetExt = tState.forwardOnBusyTo;
        } else {
          telephonyAudio.playBusyTone();
          addLog('PABX IVR', '486 Busy Here', `Ext ${targetExt} sedang sibuk.`, 'error');
          return;
        }
      }

      telephonyAudio.playIncomingRing();
      setPstn((prev) => ({
        ...prev,
        status: 'DIALING_IN',
        selectedOption: digit,
        routedExtension: targetExt,
      }));
      setExtensions((prev) => ({
        ...prev,
        [targetExt]: {
          ...prev[targetExt],
          status: PhoneStatus.RINGING_IN,
          remoteParty: 'PSTN',
          callDirection: 'inbound',
          callViaIvr: true,
        },
      }));
      addLog(
        `IVR -> Ext ${targetExt}`,
        `DTMF "${digit}" -> INVITE`,
        `Pemanggil PSTN menekan "${digit}". IVR merutekan ke Ext ${targetExt} (Incoming Call via IVR).`,
        'signal'
      );
    },
    [addLog]
  );

  const hangupPstn = useCallback(() => {
    telephonyAudio.stopContinuousTone();
    const routed = pstnRef.current.routedExtension;
    if (routed && extensionsRef.current[routed]?.remoteParty === 'PSTN') {
      hangUp(routed);
    } else {
      setPstn((prev) => ({
        ...prev,
        status: 'IDLE',
        ivrPromptText: '',
        selectedOption: null,
        routedExtension: null,
      }));
      addLog('PSTN -> PABX', 'FXO RELEASE', 'Pemanggil PSTN menutup panggilan dari menu IVR.', 'info');
    }
  }, [addLog, hangUp]);

  const updateImpairment = useCallback(
    (patch: Partial<NetworkImpairment>) => {
      setImpairment((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const runScenario = useCallback(
    (scenario: AiScenarioResponse) => {
      stopScenario();
      setActiveScenarioTitle(scenario.title);
      setActiveScenarioSummary(scenario.summary);
      setScenarioTotalSteps(scenario.steps.length);
      setScenarioStepIndex(0);
      setScenarioRunning(true);
      setActiveStepNote('Memulai eksekusi skenario...');

      addLog('AI STUDIO', 'SCENARIO START', scenario.title, 'signal');

      let elapsed = 0;
      const timers: number[] = [];

      scenario.steps.forEach((step, idx) => {
        elapsed += Math.max(250, step.delayMs || 750);
        const timerId = window.setTimeout(() => {
          setScenarioStepIndex(idx + 1);
          setActiveStepNote(step.logMessage);

          const extId = isExtensionId(step.ext) ? step.ext : undefined;

          switch (step.action) {
            case 'reset_lab':
              telephonyAudio.stopContinuousTone();
              setExtensions(structuredClone(INITIAL_EXTENSIONS));
              setPstn({
                status: 'IDLE',
                callerNumber: '+62-21-555-0199',
                ivrPromptText: '',
                selectedOption: null,
                routedExtension: null,
              });
              setImpairment({ jitterMs: 4, delayMs: 14, packetLossPct: 0, codec: 'G.711 u-Law' });
              break;
            case 'off_hook':
              if (extId) toggleHandset(extId);
              break;
            case 'dial':
              if (extId && step.digits) {
                const chars = step.digits.split('');
                chars.forEach((c, cIdx) => {
                  const subTimer = window.setTimeout(() => pressDigit(extId, c), cIdx * 160);
                  timers.push(subTimer);
                });
              }
              break;
            case 'call':
              if (extId) initiateCall(extId, step.target);
              break;
            case 'answer':
              if (extId) answerCall(extId);
              break;
            case 'hold':
              if (extId && extensionsRef.current[extId].status === PhoneStatus.CONNECTED) {
                toggleHold(extId);
              }
              break;
            case 'resume':
              if (extId && extensionsRef.current[extId].status === PhoneStatus.ON_HOLD) {
                toggleHold(extId);
              }
              break;
            case 'transfer':
              if (extId && step.target) {
                completeTransfer(extId, step.target);
              }
              break;
            case 'hangup':
              if (extId) hangUp(extId);
              break;
            case 'pstn_incoming': {
              const t = isExtensionId(step.target) ? step.target : 'IVR';
              triggerPstnIncoming(t);
              break;
            }
            case 'ivr_press':
              if (step.digits === '1' || step.digits === '2' || step.digits === '3') {
                pressIvrOption(step.digits);
              }
              break;
            case 'set_busy':
              if (extId) toggleBusyDnd(extId, step.enabled ?? true);
              break;
            case 'set_forwarding':
              if (extId) {
                const fwdTarget = step.enabled === false ? null : isExtensionId(step.target) ? step.target : '103';
                setForwardingRule(extId, fwdTarget);
              }
              break;
            case 'set_impairment':
              updateImpairment({
                jitterMs: step.jitterMs ?? 60,
                delayMs: step.delayPacketMs ?? 220,
                packetLossPct: step.packetLossPct ?? 10,
              });
              addLog(
                'VOIP GATEWAY',
                'QOS DEGRADED',
                `Impairment aktif: Jitter ${step.jitterMs ?? 60}ms, Delay ${step.delayPacketMs ?? 220}ms, Loss ${step.packetLossPct ?? 10}%.`,
                'error'
              );
              break;
            case 'reset_impairment':
              updateImpairment({ jitterMs: 4, delayMs: 14, packetLossPct: 0 });
              addLog('VOIP GATEWAY', 'QOS NOMINAL', 'Parameter jaringan dikembalikan ke normal.', 'success');
              break;
            case 'note':
              addLog('AI TERMINAL', 'DIAGNOSTIC', step.logMessage, 'info');
              break;
          }

          if (idx === scenario.steps.length - 1) {
            setScenarioRunning(false);
          }
        }, elapsed);
        timers.push(timerId);
      });

      scenarioTimersRef.current = timers;
    },
    [
      addLog,
      answerCall,
      completeTransfer,
      hangUp,
      initiateCall,
      pressDigit,
      pressIvrOption,
      setForwardingRule,
      stopScenario,
      toggleBusyDnd,
      toggleHandset,
      toggleHold,
      triggerPstnIncoming,
      updateImpairment,
    ]
  );

  const mosScore = useMemo(() => calculateMos(impairment), [impairment]);
  const isNetworkDegraded = impairment.jitterMs >= 30 || impairment.delayMs >= 150 || impairment.packetLossPct >= 3;

  const activeFlows = useMemo<ActiveLinkFlow[]>(() => {
    const flows: ActiveLinkFlow[] = [];

    if (pstn.status === 'IVR_MENU') {
      flows.push({
        id: 'pstn-ivr',
        from: 'PSTN',
        to: 'IVR',
        kind: 'signaling',
        label: 'FXO -> IVR Menu',
      });
    } else if (pstn.status === 'DIALING_IN' && pstn.routedExtension) {
      flows.push({
        id: `pstn-${pstn.routedExtension}`,
        from: 'PSTN',
        to: pstn.routedExtension,
        kind: 'signaling',
        label: `PSTN Ringing Ext ${pstn.routedExtension}`,
      });
    } else if (pstn.status === 'CONNECTED' && pstn.routedExtension) {
      flows.push({
        id: `pstn-voice-${pstn.routedExtension}`,
        from: 'PSTN',
        to: pstn.routedExtension,
        kind: isNetworkDegraded ? 'degraded' : 'voice',
        label: isNetworkDegraded ? 'PSTN Voice (Degraded QoS)' : 'PSTN Voice Active',
      });
    }

    for (const id of VALID_EXTENSIONS) {
      const ext = extensions[id];
      if (ext.status === PhoneStatus.RINGING_OUT && isExtensionId(ext.remoteParty)) {
        flows.push({
          id: `ring-${id}-${ext.remoteParty}`,
          from: id,
          to: ext.remoteParty,
          kind: 'signaling',
          label: `SIP INVITE ${id} -> ${ext.remoteParty}`,
        });
      } else if (
        (ext.status === PhoneStatus.CONNECTED || ext.status === PhoneStatus.ON_HOLD) &&
        isExtensionId(ext.remoteParty) &&
        id < ext.remoteParty
      ) {
        const peer = extensions[ext.remoteParty];
        const held = ext.status === PhoneStatus.ON_HOLD || peer.status === PhoneStatus.ON_HOLD;
        flows.push({
          id: `voice-${id}-${ext.remoteParty}`,
          from: id,
          to: ext.remoteParty,
          kind: held ? 'hold' : isNetworkDegraded ? 'degraded' : 'voice',
          label: held
            ? `MOH Hold (${id} <-> ${ext.remoteParty})`
            : isNetworkDegraded
            ? `RTP Degraded (MOS ${mosScore})`
            : `RTP Audio ${id} <-> ${ext.remoteParty}`,
        });
      }
    }

    return flows;
  }, [extensions, isNetworkDegraded, mosScore, pstn]);

  const anyActiveCall = useMemo(
    () =>
      VALID_EXTENSIONS.some(
        (id) =>
          extensions[id].status === PhoneStatus.CONNECTED ||
          extensions[id].status === PhoneStatus.RINGING_IN ||
          extensions[id].status === PhoneStatus.RINGING_OUT ||
          extensions[id].status === PhoneStatus.ON_HOLD
      ) || pstn.status !== 'IDLE',
    [extensions, pstn.status]
  );

  return {
    extensions,
    ivrConfig,
    updateIvrConfig,
    pstn,
    impairment,
    mosScore,
    isNetworkDegraded,
    sipLogs,
    selectedPhone,
    setSelectedPhone,
    muted,
    toggleMute,
    activeFlows,
    anyActiveCall,
    activeScenarioTitle,
    activeScenarioSummary,
    scenarioRunning,
    scenarioStepIndex,
    scenarioTotalSteps,
    activeStepNote,
    toggleHandset,
    pressDigit,
    clearDialDigit,
    initiateCall,
    answerCall,
    hangUp,
    toggleHold,
    toggleTransferMode,
    completeTransfer,
    toggleBusyDnd,
    setForwardingRule,
    triggerPstnIncoming,
    pressIvrOption,
    hangupPstn,
    updateImpairment,
    runScenario,
    stopScenario,
    resetLab,
    addLog,
  };
}
