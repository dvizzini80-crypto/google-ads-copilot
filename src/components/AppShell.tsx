"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Compass,
  ExternalLink,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type {
  AuditLogEntry,
  CampaignDraft,
  CampaignPatch,
  ServerCapabilities,
  WizardStepId,
  WorkspaceMode,
} from "@/types/campaign";
import { createDefaultDraft } from "@/lib/specialistEngine";
import { detectTraps } from "@/lib/benchmarks";
import { PreFlightGrillMe } from "@/components/PreFlightGrillMe";
import { WizardSteps } from "@/components/WizardSteps";
import { AuditPanel } from "@/components/AuditPanel";
import { CopilotPanel } from "@/components/CopilotPanel";
import { SettingsModal } from "@/components/SettingsModal";

const DRAFT_STORAGE_KEY = "gads_copilot_draft_v1";
const LOG_STORAGE_KEY = "gads_copilot_log_v1";
const GEMINI_KEY_STORAGE_KEY = "gads_copilot_user_gemini_key_v1";

const STEP_ITEMS: { id: WizardStepId; label: string; short: string }[] = [
  { id: "grill", label: "Grill-Me", short: "0" },
  { id: "tracking", label: "Tracking", short: "1" },
  { id: "bidding", label: "Tipo & Offerta", short: "2" },
  { id: "settings", label: "Anti-Spreco", short: "3" },
  { id: "structure", label: "Struttura", short: "4" },
  { id: "ads", label: "Annunci", short: "5" },
  { id: "launch", label: "Lancio", short: "6" },
];

export function AppShell() {
  const [mode, setMode] = useState<WorkspaceMode>("wizard");
  const [activeStep, setActiveStep] = useState<WizardStepId>("grill");
  const [draft, setDraft] = useState<CampaignDraft>(() => createDefaultDraft());
  const [changeLog, setChangeLog] = useState<AuditLogEntry[]>([]);
  const [userGeminiKey, setUserGeminiKey] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Split ratios (desktop % width, mobile % height)
  const [desktopSplit, setDesktopSplit] = useState(58);
  const [mobileSplit, setMobileSplit] = useState(55);
  const [dragging, setDragging] = useState(false);
  const splitRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft) as CampaignDraft;
        if (parsed?.grill && parsed?.settings && parsed?.structure && parsed?.ads) {
          setDraft(parsed);
        }
      }
      const savedLog = window.localStorage.getItem(LOG_STORAGE_KEY);
      if (savedLog) {
        setChangeLog(JSON.parse(savedLog) as AuditLogEntry[]);
      }
      const savedGeminiKey = window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY);
      if (savedGeminiKey) {
        setUserGeminiKey(savedGeminiKey);
      }
    } catch {
      // ignora storage corrotto
    }
    setHydrated(true);

    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ServerCapabilities | null) => {
        if (data) setCapabilities(data);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota
    }
  }, [draft, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(changeLog));
    } catch {
      // ignore quota
    }
  }, [changeLog, hydrated]);

  // Drag resize for desktop split pane
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      if (!splitRef.current) return;
      const rect = splitRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setDesktopSplit(Math.max(40, Math.min(72, Math.round(pct))));
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2400);
  }

  function addLog(action: string, after: string, source: AuditLogEntry["source"]) {
    setChangeLog((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        action,
        before: "Valore precedente",
        after,
        source,
      },
      ...prev.slice(0, 49),
    ]);
  }

  function handleApplyPatch(patch: CampaignPatch, label: string) {
    setDraft((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      level: patch.level ?? prev.level,
      grill: patch.grill ? { ...prev.grill, ...patch.grill } : prev.grill,
      tracking: patch.tracking
        ? { ...prev.tracking, ...patch.tracking }
        : prev.tracking,
      settings: patch.settings
        ? { ...prev.settings, ...patch.settings }
        : prev.settings,
      structure: patch.structure
        ? { ...prev.structure, ...patch.structure }
        : prev.structure,
      ads: patch.ads ? { ...prev.ads, ...patch.ads } : prev.ads,
    }));
    addLog(label, "Applicato dal Copilot", "ai_patch");
    showToast(`Applicato: ${label}`);
  }

  function handleResetDraft() {
    const fresh = createDefaultDraft();
    setDraft(fresh);
    setActiveStep("grill");
    setMode("wizard");
    showToast("Nuova bozza creata");
  }

  const traps = useMemo(() => detectTraps(draft), [draft]);
  const trapsByStep = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of traps) {
      if (t.severity === "critical" || t.severity === "warning") {
        counts[t.step] = (counts[t.step] || 0) + 1;
      }
    }
    return counts;
  }, [traps]);

  const activeContext = mode === "audit" ? "audit" : activeStep;

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Compass size={17} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="brand-title">Google Ads Copilot</div>
            <span className="brand-sub">Doppia schermata · Pratica Anti-Spreco</span>
          </div>
        </div>

        {/* Center switcher (desktop) */}
        <div className="topbar-center">
          <div className="segmented" role="tablist" aria-label="Modalità di lavoro">
            <button
              id="mode-wizard-btn"
              type="button"
              role="tab"
              aria-selected={mode === "wizard"}
              className={mode === "wizard" ? "active" : ""}
              onClick={() => setMode("wizard")}
            >
              Nuova Campagna
            </button>
            <button
              id="mode-audit-btn"
              type="button"
              role="tab"
              aria-selected={mode === "audit"}
              className={mode === "audit" ? "active" : ""}
              onClick={() => setMode("audit")}
            >
              Audit Esistenti
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Livello spiegazioni">
            <button
              id="level-beginner-btn"
              type="button"
              className={draft.level === "beginner" ? "active" : ""}
              onClick={() => setDraft((d) => ({ ...d, level: "beginner" }))}
            >
              Principiante
            </button>
            <button
              id="level-expert-btn"
              type="button"
              className={draft.level === "expert" ? "active" : ""}
              onClick={() => setDraft((d) => ({ ...d, level: "expert" }))}
            >
              Esperto
            </button>
          </div>
        </div>

        <div className="topbar-actions">
          <a
            href="https://ads.google.com"
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm hide-sm"
            title="Apri la console reale di Google Ads in un'altra finestra"
          >
            <ExternalLink size={13} />
            <span>Apri Google Ads</span>
          </a>
          <button
            id="btn-open-settings"
            type="button"
            className="btn btn-sm"
            onClick={() => setSettingsOpen(true)}
            aria-label="Impostazioni e AI gratuita"
          >
            <Settings size={14} />
            <span className="hide-sm">Impostazioni</span>
          </button>
        </div>
      </header>

      {/* Main Split Container */}
      <div
        ref={splitRef}
        className="split-container"
        style={
          {
            "--split-desktop": `${desktopSplit}%`,
            "--split-mobile": `${mobileSplit}%`,
          } as React.CSSProperties
        }
      >
        {/* LEFT / TOP PANE — OPERATIVE WORKSPACE */}
        <main className="pane-left">
          {/* Compact mobile switcher strip */}
          <div className="mobile-mode-strip">
            <div className="segmented" style={{ padding: 2 }}>
              <button
                type="button"
                className={mode === "wizard" ? "active" : ""}
                onClick={() => setMode("wizard")}
                style={{ padding: "3px 8px", fontSize: 11.5 }}
              >
                Nuova
              </button>
              <button
                type="button"
                className={mode === "audit" ? "active" : ""}
                onClick={() => setMode("audit")}
                style={{ padding: "3px 8px", fontSize: 11.5 }}
              >
                Audit
              </button>
            </div>
            <div className="segmented" style={{ padding: 2 }}>
              <button
                type="button"
                className={draft.level === "beginner" ? "active" : ""}
                onClick={() => setDraft((d) => ({ ...d, level: "beginner" }))}
                style={{ padding: "3px 7px", fontSize: 11 }}
              >
                Base
              </button>
              <button
                type="button"
                className={draft.level === "expert" ? "active" : ""}
                onClick={() => setDraft((d) => ({ ...d, level: "expert" }))}
                style={{ padding: "3px 7px", fontSize: 11 }}
              >
                Pro
              </button>
            </div>
          </div>

          {/* Wizard stepper */}
          {mode === "wizard" && (
            <nav className="stepper-bar" aria-label="Passaggi campagna">
              {STEP_ITEMS.map((item) => {
                const isActive = activeStep === item.id;
                const hasTrap = (trapsByStep[item.id] ?? 0) > 0;
                const isDone = item.id === "grill" && draft.grill.completed;
                return (
                  <button
                    key={item.id}
                    id={`step-btn-${item.id}`}
                    type="button"
                    className={`step-pill ${isActive ? "active" : ""} ${
                      hasTrap && !isActive ? "has-trap" : isDone && !isActive ? "done" : ""
                    }`}
                    onClick={() => setActiveStep(item.id)}
                  >
                    <span className="step-num">{item.short}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Scrollable Left Content */}
          <div className="pane-scroll">
            {mode === "wizard" ? (
              activeStep === "grill" ? (
                <PreFlightGrillMe
                  draft={draft}
                  onUpdateGrill={(partial) =>
                    setDraft((d) => ({
                      ...d,
                      grill: { ...d.grill, ...partial },
                    }))
                  }
                  onApplyPatch={handleApplyPatch}
                  onFinishGrill={() => {
                    setDraft((d) => ({
                      ...d,
                      grill: { ...d.grill, completed: true },
                    }));
                    setActiveStep("tracking");
                  }}
                />
              ) : (
                <WizardSteps
                  step={activeStep}
                  draft={draft}
                  onUpdateDraft={setDraft}
                  onApplyPatch={handleApplyPatch}
                  onNavigate={setActiveStep}
                  onLogApplied={(action, after) => addLog(action, after, "audit")}
                />
              )
            ) : (
              <AuditPanel
                onLogApplied={(action, after) => addLog(action, after, "audit")}
              />
            )}
          </div>
        </main>

        {/* Desktop draggable vertical splitter */}
        <div
          className={`splitter-desktop ${dragging ? "dragging" : ""}`}
          onMouseDown={() => setDragging(true)}
          role="separator"
          aria-orientation="vertical"
          aria-label="Ridimensiona pannelli"
        />

        {/* Mobile horizontal split bar (always visible!) */}
        <div className="splitter-mobile" aria-label="Proporzioni doppia schermata smartphone">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <ShieldCheck size={12} style={{ color: "var(--accent)" }} />
            Split Campagna / AI
          </span>
          <div className="splitter-mobile-ratios">
            {[55, 70, 35].map((ratio) => (
              <button
                key={ratio}
                type="button"
                className={`ratio-btn ${mobileSplit === ratio ? "active" : ""}`}
                onClick={() => setMobileSplit(ratio)}
              >
                {ratio}/{100 - ratio}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT / BOTTOM PANE — AI SENIOR COPILOT */}
        <CopilotPanel
          draft={draft}
          activeContext={activeContext}
          capabilities={capabilities}
          userGeminiKey={userGeminiKey}
          onApplyPatch={handleApplyPatch}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </div>

      {/* Confirmation Toast */}
      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 18,
            left: "50%",
            transform: "translateX(-50%)",
            background: "#0f172a",
            color: "#ffffff",
            padding: "8px 14px",
            borderRadius: 99,
            fontSize: 12.5,
            fontWeight: 600,
            boxShadow: "var(--shadow-lg)",
            zIndex: 90,
          }}
        >
          {toast}
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        capabilities={capabilities}
        userGeminiKey={userGeminiKey}
        onSaveUserGeminiKey={(key) => {
          const trimmed = key.trim();
          setUserGeminiKey(trimmed);
          try {
            if (trimmed) {
              window.localStorage.setItem(GEMINI_KEY_STORAGE_KEY, trimmed);
            } else {
              window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
            }
          } catch {
            // ignore storage errors
          }
        }}
        changeLog={changeLog}
        onResetDraft={handleResetDraft}
      />
    </div>
  );
}
