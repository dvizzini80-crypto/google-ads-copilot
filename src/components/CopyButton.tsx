"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  value: string;
  label?: string;
  size?: "xs" | "sm";
  className?: string;
  id?: string;
}

export function CopyButton({
  value,
  label = "Copia",
  size = "xs",
  className = "",
  id,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      id={id}
      type="button"
      onClick={handleCopy}
      disabled={!value}
      className={`btn btn-${size} ${className}`}
      title="Copia negli appunti per incollarlo in Google Ads"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      <span>{copied ? "Copiato" : label}</span>
    </button>
  );
}
