import React from 'react';

/**
 * Premium SVG icon set for Emy app.
 * Each icon is self-contained with glow effects and transparent bg.
 * Props: size (number, default 40)
 */

export function IconStartConversation({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="chat-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Main bubble */}
      <path
        d="M8 10C8 8.343 9.343 7 11 7H29C30.657 7 32 8.343 32 10V22C32 23.657 30.657 25 29 25H22L17 33V25H11C9.343 25 8 23.657 8 22V10Z"
        fill="rgba(122,62,255,0.18)"
        stroke="rgba(122,62,255,0.85)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        filter="url(#chat-glow)"
      />
      {/* Dots inside */}
      <circle cx="15" cy="16" r="1.5" fill="rgba(122,62,255,0.9)" />
      <circle cx="20" cy="16" r="1.5" fill="rgba(122,62,255,0.9)" />
      <circle cx="25" cy="16" r="1.5" fill="rgba(122,62,255,0.9)" />
    </svg>
  );
}

export function IconSheStopped({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="ghost-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="ghost-fade" x1="20" y1="8" x2="20" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(122,62,255,0.8)" />
          <stop offset="100%" stopColor="rgba(122,62,255,0)" />
        </linearGradient>
      </defs>
      {/* Head */}
      <circle
        cx="20" cy="13" r="5.5"
        fill="rgba(122,62,255,0.12)"
        stroke="url(#ghost-fade)"
        strokeWidth="1.5"
        filter="url(#ghost-glow)"
      />
      {/* Body — fading silhouette */}
      <path
        d="M12 30C12 25.582 15.582 22 20 22C24.418 22 28 25.582 28 30"
        stroke="url(#ghost-fade)"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="rgba(122,62,255,0.07)"
        filter="url(#ghost-glow)"
      />
      {/* Fade lines suggesting disappearing */}
      <line x1="24" y1="34" x2="28" y2="34" stroke="rgba(122,62,255,0.25)" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="26" y1="34" x2="32" y2="34" stroke="rgba(122,62,255,0.12)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconInviteOut({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="cal-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Calendar body */}
      <rect
        x="7" y="10" width="26" height="23"
        rx="3.5"
        fill="rgba(212,175,55,0.12)"
        stroke="rgba(212,175,55,0.85)"
        strokeWidth="1.5"
        filter="url(#cal-glow)"
      />
      {/* Header bar */}
      <rect x="7" y="10" width="26" height="8" rx="3.5" fill="rgba(212,175,55,0.22)" />
      <rect x="7" y="15" width="26" height="3" fill="rgba(212,175,55,0.22)" />
      {/* Hook pins */}
      <line x1="14" y1="7" x2="14" y2="13" stroke="rgba(212,175,55,0.85)" strokeWidth="1.8" strokeLinecap="round" filter="url(#cal-glow)" />
      <line x1="26" y1="7" x2="26" y2="13" stroke="rgba(212,175,55,0.85)" strokeWidth="1.8" strokeLinecap="round" filter="url(#cal-glow)" />
      {/* Star/highlight dot in center */}
      <circle cx="20" cy="25" r="3" fill="rgba(212,175,55,0.9)" filter="url(#cal-glow)" />
    </svg>
  );
}

export function IconInterest({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="heart-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="heart-grad" x1="10" y1="10" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(180,100,255,0.9)" />
          <stop offset="100%" stopColor="rgba(122,62,255,0.9)" />
        </linearGradient>
      </defs>
      {/* Outer glow heart */}
      <path
        d="M20 32C20 32 8 24.5 8 16.5C8 12.358 11.358 9 15.5 9C17.685 9 19.5 10.3 20 11C20.5 10.3 22.315 9 24.5 9C28.642 9 32 12.358 32 16.5C32 24.5 20 32 20 32Z"
        fill="rgba(122,62,255,0.15)"
        stroke="url(#heart-grad)"
        strokeWidth="1.8"
        strokeLinejoin="round"
        filter="url(#heart-glow)"
      />
      {/* Inner highlight */}
      <path
        d="M20 28C20 28 11 21.5 11 16C11 13.239 13.239 11 16 11C17.5 11 18.75 11.75 19.5 12.5"
        stroke="rgba(180,130,255,0.35)"
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function IconStrategy({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="target-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Outer ring */}
      <circle cx="20" cy="20" r="12" fill="rgba(212,175,55,0.08)" stroke="rgba(212,175,55,0.7)" strokeWidth="1.5" filter="url(#target-glow)" />
      {/* Middle ring */}
      <circle cx="20" cy="20" r="7.5" fill="rgba(212,175,55,0.1)" stroke="rgba(212,175,55,0.55)" strokeWidth="1.2" />
      {/* Inner dot */}
      <circle cx="20" cy="20" r="3" fill="rgba(212,175,55,0.95)" filter="url(#target-glow)" />
      {/* Arrow */}
      <line x1="28" y1="12" x2="22.5" y2="17.5" stroke="rgba(212,175,55,0.9)" strokeWidth="1.8" strokeLinecap="round" filter="url(#target-glow)" />
      <polyline points="28,12 28,16.5 23.5,12" fill="none" stroke="rgba(212,175,55,0.9)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function IconScreenshot({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="cam-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Camera body */}
      <rect x="6" y="13" width="28" height="20" rx="4" fill="rgba(122,62,255,0.12)" stroke="rgba(122,62,255,0.8)" strokeWidth="1.5" filter="url(#cam-glow)" />
      {/* Lens outer */}
      <circle cx="20" cy="23" r="5.5" fill="rgba(122,62,255,0.1)" stroke="rgba(122,62,255,0.75)" strokeWidth="1.4" filter="url(#cam-glow)" />
      {/* Lens inner */}
      <circle cx="20" cy="23" r="2.5" fill="rgba(122,62,255,0.6)" />
      {/* Flash bump */}
      <path d="M15 13L17 9H23L25 13" fill="rgba(122,62,255,0.18)" stroke="rgba(122,62,255,0.7)" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}