"use client";

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { clsx } from "clsx";
import { SITE_NAME, SITE_URL, buildShareUrl } from "@/config/seo";
import { useTranslation } from "@/features/i18n";

interface ShareButtonProps {
  symbol?: string;
  symbolName?: string;
  variant?: "hero" | "toolbar";
  className?: string;
}

const emptySubscribe = () => () => {};

function getCanNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

function getShareOrigin(): string {
  if (typeof window === "undefined") return SITE_URL;
  const { hostname, origin } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return SITE_URL;
  }
  return origin;
}

export function ShareButton({
  symbol,
  symbolName,
  variant = "hero",
  className,
}: ShareButtonProps) {
  const { locale } = useTranslation();
  const isId = locale === "id";
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const canNativeShare = useSyncExternalStore(
    emptySubscribe,
    getCanNativeShare,
    () => false
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const shareUrl = buildShareUrl(symbol, getShareOrigin());
  const shareTitle = symbol
    ? `${symbol}${symbolName ? ` (${symbolName})` : ""} — ${SITE_NAME}`
    : isId
      ? `${SITE_NAME} | Screener Saham IDX, Crypto & FX Real-Time`
      : `${SITE_NAME} | Real-Time IDX Stock, Crypto & FX Screener`;

  const shareText = symbol
    ? isId
      ? `Pantau pergerakan ${symbol}${symbolName ? ` (${symbolName})` : ""} live di ${SITE_NAME}:`
      : `Track ${symbol}${symbolName ? ` (${symbolName})` : ""} live on ${SITE_NAME}:`
    : isId
      ? `Pantau saham gorengan IDX, crypto, forex & US stocks secara real-time di ${SITE_NAME}:`
      : `Track volatile IDX stocks, crypto, forex & US stocks in real-time on ${SITE_NAME}:`;

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  const encodedCombined = encodeURIComponent(`${shareText} ${shareUrl}`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const input = document.createElement("input");
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl,
      });
      setOpen(false);
    } catch {
      // User cancelled share sheet
    }
  };

  const channels = [
    {
      name: "WhatsApp",
      href: `https://wa.me/?text=${encodedCombined}`,
      accent: "hover:text-[#3fdf97]",
    },
    {
      name: "Telegram",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      accent: "hover:text-[#38bdf8]",
    },
    {
      name: "X / Twitter",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`,
      accent: "hover:text-[#f4c41b]",
    },
    {
      name: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      accent: "hover:text-[#60a5fa]",
    },
    {
      name: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      accent: "hover:text-[#93c5fd]",
    },
  ];

  return (
    <div ref={containerRef} className={clsx("relative inline-block", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        aria-label={isId ? "Bagikan tautan pasar" : "Share market link"}
        onClick={() => setOpen((prev) => !prev)}
        className={
          variant === "hero"
            ? "secondary-action"
            : "inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 border border-[#757e8a] bg-[#3c3f5f] text-[#c3e6eb] font-mono text-sm leading-none shadow-[2px_2px_0_#211f30] transition-colors hover:bg-[#484d6e] hover:border-[#f4c41b]"
        }
      >
        <Share2 className="size-4 shrink-0" aria-hidden="true" />
        <span>{isId ? "Bagikan" : "Share"}</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={isId ? "Opsi bagikan" : "Share options"}
          className={clsx(
            "ui-pop-in absolute top-[calc(100%+0.5rem)] z-[120] w-60 border-2 border-[#757e8a] bg-[#2a2839] p-1.5 font-mono text-sm text-[#c3e6eb] shadow-[5px_5px_0_#1b1926]",
            variant === "hero" ? "left-0 sm:left-auto sm:right-0" : "right-0"
          )}
        >
          <div className="border-b border-[#55607e] px-2.5 py-2 text-[11px] uppercase tracking-wider text-[#94a3b8]">
            {symbol
              ? `${isId ? "Bagikan" : "Share"} ${symbol}`
              : isId
                ? "Bagikan Gorengan Index"
                : "Share Gorengan Index"}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={handleCopy}
            className="flex w-full items-center justify-between gap-2 px-2.5 py-2.5 text-left text-xs text-[#c3e6eb] transition-colors hover:bg-[#3c3f5f] hover:text-[#f4c41b]"
          >
            <span className="flex items-center gap-2">
              {copied ? (
                <Check className="size-3.5 text-[#3fdf97]" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              <span>
                {copied
                  ? isId
                    ? "Tautan tersalin!"
                    : "Link copied!"
                  : isId
                    ? "Salin tautan"
                    : "Copy link"}
              </span>
            </span>
          </button>

          {canNativeShare && (
            <button
              type="button"
              role="menuitem"
              onClick={handleNativeShare}
              className="flex w-full items-center justify-between gap-2 px-2.5 py-2.5 text-left text-xs text-[#f4c41b] transition-colors hover:bg-[#3c3f5f]"
            >
              <span className="flex items-center gap-2">
                <Share2 className="size-3.5" aria-hidden="true" />
                <span>{isId ? "Bagikan via perangkat…" : "Share via device…"}</span>
              </span>
            </button>
          )}

          <div className="my-1 border-t border-[#55607e]/70" />

          {channels.map((channel) => (
            <a
              key={channel.name}
              role="menuitem"
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className={clsx(
                "flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs text-[#c3e6eb] transition-colors hover:bg-[#3c3f5f]",
                channel.accent
              )}
            >
              <span>{channel.name}</span>
              <ExternalLink className="size-3 opacity-60" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
