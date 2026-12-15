import { useEffect, useState } from 'react';
import { Maximize2, RadioTower, RotateCcw, Server, Volume2, VolumeX } from 'lucide-react';
import { DeviceInspectorDrawer } from './components/DeviceInspectorDrawer';
import { IsometricWorkstation } from './components/IsometricWorkstation';
import { MonitorFocusModal } from './components/MonitorFocusModal';
import { PabxCoreModal } from './components/PabxCoreModal';
import { usePabxSimulator } from './hooks/usePabxSimulator';
import { DeviceId, ExtensionId } from './types/telephony';

export default function App() {
  const sim = usePabxSimulator();
  const [aiSyncBusy, setAiSyncBusy] = useState(false);

  const [pabxModalOpen, setPabxModalOpen] = useState(false);
  const [monitorZoomOpen, setMonitorZoomOpen] = useState(false);
  const [inspectedDevice, setInspectedDevice] = useState<DeviceId | null>(null);

  const handleCycleForward = (extId: ExtensionId) => {
    const others = (['101', '102', '103'] as ExtensionId[]).filter((id) => id !== extId);
    const current = sim.extensions[extId].forwardOnBusyTo;
    if (!current) {
      sim.setForwardingRule(extId, others[0]);
    } else if (current === others[0]) {
      sim.setForwardingRule(extId, others[1]);
    } else {
      sim.setForwardingRule(extId, null);
    }
  };

  // Direct keyboard dialing support for the currently selected desk IP phone
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'textarea' || activeTag === 'input' || activeTag === 'select') {
        return;
      }

      if (/^[0-9*#]$/.test(e.key)) {
        e.preventDefault();
        sim.pressDigit(sim.selectedPhone, e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        sim.clearDialDigit(sim.selectedPhone);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        sim.initiateCall(sim.selectedPhone);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        sim.hangUp(sim.selectedPhone);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sim]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B111E] text-slate-100">
      {/* Permanent Top Header */}
      <header className="border-b border-slate-800/90 bg-[#0D1424]">
        <div className="max-w-[1560px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
              <RadioTower className="w-5 h-5 text-cyan-400" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white leading-tight truncate">
                AI-POWERED PABX SIMULATOR &amp; TELEPHONY TRAINER — Created by: Orhyzae Alifah Tamsur
              </h1>
              <p className="text-xs text-cyan-300/90 truncate">
                Telecommunication &amp; AI Systems Lab · Klik perangkat di meja untuk mensimulasikan atau inspeksi modul internal
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMonitorZoomOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Monitor Focus</span>
            </button>

            <button
              type="button"
              onClick={() => setPabxModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Server className="w-3.5 h-3.5 text-cyan-400" />
              <span>Inspeksi PABX Core</span>
            </button>

            <button
              type="button"
              onClick={sim.toggleMute}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                sim.muted
                  ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25'
              }`}
              title="Aktifkan atau bisukan efek suara Web Audio API"
            >
              {sim.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{sim.muted ? 'Audio: Bisukan' : 'Audio: Aktif'}</span>
            </button>

            <button
              type="button"
              onClick={() => sim.resetLab(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Lab</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Viewport Interactive Lab Desk Scene */}
      <main className="flex-1 flex flex-col">
        <IsometricWorkstation
          extensions={sim.extensions}
          pstn={sim.pstn}
          impairment={sim.impairment}
          mosScore={sim.mosScore}
          isNetworkDegraded={sim.isNetworkDegraded}
          activeFlows={sim.activeFlows}
          anyActiveCall={sim.anyActiveCall}
          aiSyncActive={sim.scenarioRunning || aiSyncBusy}
          sipLogs={sim.sipLogs}
          selectedPhone={sim.selectedPhone}
          activeScenarioTitle={sim.activeScenarioTitle}
          scenarioRunning={sim.scenarioRunning}
          scenarioStepIndex={sim.scenarioStepIndex}
          scenarioTotalSteps={sim.scenarioTotalSteps}
          activeStepNote={sim.activeStepNote}
          onRunScenario={sim.runScenario}
          onStopScenario={sim.stopScenario}
          onSelectPhone={sim.setSelectedPhone}
          onInspectDevice={(id) => setInspectedDevice(id)}
          onOpenPabxModal={() => setPabxModalOpen(true)}
          onOpenMonitorZoom={() => setMonitorZoomOpen(true)}
          onToggleHandset={sim.toggleHandset}
          onPressDigit={sim.pressDigit}
          onClearDigit={sim.clearDialDigit}
          onCall={(id) => sim.initiateCall(id)}
          onAnswer={sim.answerCall}
          onHangup={sim.hangUp}
          onToggleHold={sim.toggleHold}
          onToggleTransfer={sim.toggleTransferMode}
          onCompleteTransfer={sim.completeTransfer}
          onCycleForward={handleCycleForward}
          onToggleBusy={(id) => sim.toggleBusyDnd(id)}
          onTriggerPstn={() => sim.triggerPstnIncoming('IVR')}
          onPressIvr={sim.pressIvrOption}
          onHangupPstn={sim.hangupPstn}
          onAiLoadingChange={setAiSyncBusy}
        />
      </main>

      {/* Clean Lab Attribution Footer */}
      <footer className="border-t border-slate-800/80 bg-[#090F1B] py-2 px-4 sm:px-6 text-xs text-slate-400">
        <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            Klik gagang telepon untuk Off-Hook/Answer, klik kotak PABX untuk simulasi modul internal, atau klik Monitor untuk Focus Mode.
          </span>
          <span className="font-medium text-cyan-300">
            Created by: Orhyzae Alifah Tamsur (Telecommunication &amp; AI Systems Lab)
          </span>
        </div>
      </footer>

      {/* Modal 1: Inspeksi Internal PABX Core */}
      <PabxCoreModal
        open={pabxModalOpen}
        onClose={() => setPabxModalOpen(false)}
        extensions={sim.extensions}
        pstn={sim.pstn}
        impairment={sim.impairment}
        mosScore={sim.mosScore}
        ivrConfig={sim.ivrConfig}
        activeFlows={sim.activeFlows}
        onUpdateImpairment={sim.updateImpairment}
        onUpdateIvrConfig={sim.updateIvrConfig}
        onSetForwardingRule={sim.setForwardingRule}
        onToggleBusy={(id) => sim.toggleBusyDnd(id)}
        onTriggerPstn={() => sim.triggerPstnIncoming('IVR')}
        onTestRingExt={(ext) => {
          sim.addLog('PABX FXS', 'RING TEST 90V AC', `Uji nada dering pada Port FXS Ext ${ext}.`, 'signal');
        }}
      />

      {/* Modal 2: Monitor Komputer Utama Zoom / Focus Mode */}
      <MonitorFocusModal
        open={monitorZoomOpen}
        onClose={() => setMonitorZoomOpen(false)}
        extensions={sim.extensions}
        pstn={sim.pstn}
        impairment={sim.impairment}
        mosScore={sim.mosScore}
        isNetworkDegraded={sim.isNetworkDegraded}
        activeFlows={sim.activeFlows}
        sipLogs={sim.sipLogs}
        ivrConfig={sim.ivrConfig}
        activeScenarioTitle={sim.activeScenarioTitle}
        activeScenarioSummary={sim.activeScenarioSummary}
        scenarioRunning={sim.scenarioRunning}
        scenarioStepIndex={sim.scenarioStepIndex}
        scenarioTotalSteps={sim.scenarioTotalSteps}
        activeStepNote={sim.activeStepNote}
        onUpdateIvrConfig={sim.updateIvrConfig}
        onRunScenario={sim.runScenario}
        onStopScenario={sim.stopScenario}
        onUpdateImpairment={sim.updateImpairment}
        onSetForwardingRule={sim.setForwardingRule}
        onToggleBusy={(id) => sim.toggleBusyDnd(id)}
        onTriggerPstn={() => sim.triggerPstnIncoming('IVR')}
        onPressIvr={sim.pressIvrOption}
        onHangupPstn={sim.hangupPstn}
      />

      {/* Drawer: Non-Disruptive Device Inspector */}
      <DeviceInspectorDrawer
        deviceId={inspectedDevice}
        onClose={() => setInspectedDevice(null)}
        extensions={sim.extensions}
        pstn={sim.pstn}
        impairment={sim.impairment}
        onOpenPabxModal={() => setPabxModalOpen(true)}
        onOpenMonitorZoom={() => setMonitorZoomOpen(true)}
        onToggleHandset={sim.toggleHandset}
      />
    </div>
  );
}
