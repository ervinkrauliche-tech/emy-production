import React, { useMemo } from 'react';

const DAY_DYNAMIC_BASE = '/emy/day-dynamic/dias';

const DAY_DYNAMIC_ASSETS = {
  sky: {
    morning: [
      `${DAY_DYNAMIC_BASE}/turnos do dia/manha/manha1.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/manha/manha2.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/manha/manha3.png`,
    ],
    afternoon: [
      `${DAY_DYNAMIC_BASE}/turnos do dia/tarde/tarde1.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/tarde/tarde2.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/tarde/tarde3.png`,
    ],
    night: [
      `${DAY_DYNAMIC_BASE}/turnos do dia/noite/noite1.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/noite/noite2.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/noite/noite3.png`,
    ],
  },
  skyDesktop: {
    morning: [
      `${DAY_DYNAMIC_BASE}/turnos do dia/manhapc/manha1pc.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/manhapc/manha2pc.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/manhapc/manha3pc.png`,
    ],
    afternoon: [
      `${DAY_DYNAMIC_BASE}/turnos do dia/tardepc/tarde1pc.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/tardepc/tarde2pc.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/tardepc/tarde3pc.png`,
    ],
    night: [
      `${DAY_DYNAMIC_BASE}/turnos do dia/noitepc/noite1pc.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/noitepc/noite2pc.png`,
      `${DAY_DYNAMIC_BASE}/turnos do dia/noitepc/noite3pc.png`,
    ],
  },
  base: {
    morning: `${DAY_DYNAMIC_BASE}/base/basemanha.png`,
    afternoon: `${DAY_DYNAMIC_BASE}/base/basetarde.png`,
    night: `${DAY_DYNAMIC_BASE}/base/basenoite.png`,
  },
  baseDesktop: {
    morning: `${DAY_DYNAMIC_BASE}/base/basepc/basemanhapc.png`,
    afternoon: `${DAY_DYNAMIC_BASE}/base/basepc/baasetardepc.png`,
    night: `${DAY_DYNAMIC_BASE}/base/basepc/basenoitepc.png`,
  },
  sun: `${DAY_DYNAMIC_BASE}/sol e lua/sol.png`,
  moon: `${DAY_DYNAMIC_BASE}/sol e lua/lua.png`,
  clouds: {
    clear: [],
    normal: [
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemnormal/nuvem1.png`,
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemnormal/nuvem2.png`,
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemnormal/nuvem3.png`,
    ],
    cloudy: [
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemnublado/nuvemnublado1.png`,
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemnublado/nuvemnublado2.png`,
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemnublado/nuvemnublado3.png`,
    ],
    rain: [
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemchuva/nuvemchuva1.png`,
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemchuva/nuvemchuva2.png`,
      `${DAY_DYNAMIC_BASE}/nuvem/nuvemchuva/nuvemchuva3.png`,
    ],
  },
  rain: {
    soft: `${DAY_DYNAMIC_BASE}/chuvas/chuva fraca.png`,
    medium: `${DAY_DYNAMIC_BASE}/chuvas/chuvamedia.png`,
    strong: `${DAY_DYNAMIC_BASE}/chuvas/chuvaforte.png`,
  },
  rainDesktop: {
    soft: `${DAY_DYNAMIC_BASE}/chuvas/chuva pc/chuvafracapc.png`,
    medium: `${DAY_DYNAMIC_BASE}/chuvas/chuva pc/chuvamediapc.png`,
    strong: `${DAY_DYNAMIC_BASE}/chuvas/chuva pc/cchuvagrossapc.png`,
  },
};

const CLOUD_ASPECT_RATIOS = {
  normal: [1448 / 1086, 1619 / 971, 1448 / 1086],
  cloudy: [1619 / 971, 1619 / 971, 1774 / 887],
  rain: [1619 / 971, 1619 / 971, 1774 / 887],
};

const CLOUD_LAYOUTS = {
  clear: [],
  normal: [
    { id: 'n-1', sourceIndex: 0, top: 'clamp(18px, 3dvh, 30px)', width: 'clamp(116px, 31vw, 144px)', opacity: 1, duration: 196, delay: -68, scale: 0.74 },
    { id: 'n-2', sourceIndex: 1, top: 'clamp(30px, 5.8dvh, 54px)', width: 'clamp(138px, 38vw, 174px)', opacity: 1, duration: 162, delay: -121, scale: 0.88 },
    { id: 'n-3', sourceIndex: 2, top: 'clamp(78px, 11dvh, 104px)', width: 'clamp(108px, 30vw, 138px)', opacity: 1, duration: 212, delay: -18, scale: 0.72 },
    { id: 'n-4', sourceIndex: 0, top: 'clamp(246px, 31dvh, 292px)', width: 'clamp(118px, 32vw, 150px)', opacity: 1, duration: 184, delay: -151, scale: 0.8 },
  ],
  cloudy: [
    { id: 'c-1', sourceIndex: 0, top: 'clamp(28px, 4.5dvh, 46px)', width: 'clamp(172px, 46vw, 220px)', opacity: 1, duration: 210, delay: -58, scale: 0.82 },
    { id: 'c-2', sourceIndex: 1, top: 'clamp(58px, 8dvh, 82px)', width: 'clamp(194px, 51vw, 250px)', opacity: 1, duration: 176, delay: -54, scale: 0.9 },
    { id: 'c-3', sourceIndex: 2, top: 'clamp(86px, 12dvh, 118px)', width: 'clamp(162px, 43vw, 208px)', opacity: 1, duration: 230, delay: -83, scale: 0.76 },
    { id: 'c-4', sourceIndex: 0, top: 'clamp(122px, 17dvh, 156px)', width: 'clamp(204px, 54vw, 264px)', opacity: 1, duration: 192, delay: -92, scale: 0.92 },
    { id: 'c-5', sourceIndex: 1, top: 'clamp(114px, 16dvh, 148px)', width: 'clamp(158px, 42vw, 204px)', opacity: 1, duration: 244, delay: -135, scale: 0.78 },
    { id: 'c-6', sourceIndex: 2, top: 'clamp(160px, 21dvh, 202px)', width: 'clamp(196px, 52vw, 248px)', opacity: 1, duration: 220, delay: -143, scale: 0.9 },
    { id: 'c-7', sourceIndex: 0, top: 'clamp(214px, 28dvh, 260px)', width: 'clamp(150px, 40vw, 192px)', opacity: 1, duration: 262, delay: -118, scale: 0.76 },
    { id: 'c-8', sourceIndex: 1, top: 'clamp(274px, 36dvh, 324px)', width: 'clamp(184px, 49vw, 232px)', opacity: 1, duration: 204, delay: -128, scale: 0.86 },
    { id: 'c-9', sourceIndex: 2, top: 'clamp(330px, 43dvh, 382px)', width: 'clamp(132px, 35vw, 168px)', opacity: 1, duration: 278, delay: -92, scale: 0.7 },
    { id: 'c-10', sourceIndex: 0, top: 'clamp(388px, 50dvh, 452px)', width: 'clamp(174px, 46vw, 218px)', opacity: 1, duration: 236, delay: -161, scale: 0.82 },
  ],
  rain: [
    { id: 'r-1', sourceIndex: 0, top: 'clamp(36px, 5.4dvh, 58px)', width: 'clamp(262px, 70vw, 338px)', opacity: 1, duration: 190, delay: -57, scale: 0.88, rainHeight: 'clamp(136px, 22dvh, 198px)' },
    { id: 'r-2', sourceIndex: 1, top: 'clamp(92px, 12dvh, 122px)', width: 'clamp(252px, 67vw, 322px)', opacity: 1, duration: 166, delay: -55, scale: 0.84, rainHeight: 'clamp(132px, 21dvh, 190px)' },
    { id: 'r-3', sourceIndex: 2, top: 'clamp(150px, 20dvh, 184px)', width: 'clamp(268px, 71vw, 338px)', opacity: 1, duration: 218, delay: -87, scale: 0.86, rainHeight: 'clamp(126px, 20dvh, 184px)' },
    { id: 'r-4', sourceIndex: 0, top: 'clamp(214px, 28dvh, 260px)', width: 'clamp(224px, 60vw, 292px)', opacity: 1, duration: 202, delay: -101, scale: 0.76, rainHeight: 'clamp(112px, 18dvh, 166px)', rain: false },
    { id: 'r-5', sourceIndex: 1, top: 'clamp(298px, 39dvh, 354px)', width: 'clamp(228px, 61vw, 296px)', opacity: 1, duration: 232, delay: -141, scale: 0.78, rainHeight: 'clamp(108px, 18dvh, 162px)', rain: false },
  ],
};

const BASE_LAYER_STYLES = {
  morning: {
    transform: 'translateY(0)',
    objectPosition: 'center bottom',
  },
  afternoon: {
    transform: 'translateY(0)',
    objectPosition: 'center bottom',
  },
  night: {
    transform: 'translateY(0)',
    objectPosition: 'center bottom',
  },
};

const BASE_LAYER_MASK =
  'linear-gradient(180deg, transparent 0%, transparent 62%, rgba(0,0,0,0.20) 69%, #000 76%, #000 100%)';

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function freezeDynamicViewportUnits(value, stableHeight) {
  if (!stableHeight || typeof value !== 'string') return value;
  return value.replace(/(-?\d+(?:\.\d+)?)dvh/g, (_, amount) => {
    const px = (Number(amount) / 100) * Number(stableHeight);
    return `${px.toFixed(2)}px`;
  });
}

function getSunProgress(dayState, periodProgress) {
  if (dayState === 'morning') return clamp(periodProgress) * 0.5;
  if (dayState === 'afternoon') return 0.5 + clamp(periodProgress) * 0.5;
  return null;
}

function getEdgeFade(progress, edge = 0.08) {
  return Math.min(1, progress / edge, (1 - progress) / edge);
}

function getSunStyle(dayState, periodProgress, reducedMotion) {
  const sunProgress = getSunProgress(dayState, periodProgress);
  if (sunProgress === null) return { opacity: 0, pointerEvents: 'none' };

  const arc = Math.sin(sunProgress * Math.PI);
  const descent = Math.max(0, sunProgress - 0.5) * 18;
  const left = 12 + sunProgress * 76;
  const top = 44 - arc * 30 + descent;
  const opacity = clamp(getEdgeFade(sunProgress, 0.07) * 0.92);

  return {
    left: `${left}%`,
    top: `${top}%`,
    opacity,
    transform: 'translate3d(-50%, -50%, 0)',
    transition: reducedMotion ? 'opacity 180ms ease' : 'left 68s linear, top 68s linear, opacity 900ms ease',
  };
}

function getMoonStyle(dayState, periodProgress, reducedMotion) {
  if (dayState !== 'night') return { opacity: 0, pointerEvents: 'none' };

  const progress = clamp(periodProgress);
  const arc = Math.sin(progress * Math.PI);
  const descent = Math.max(0, progress - 0.5) * 16;
  const left = 14 + progress * 72;
  const top = 42 - arc * 26 + descent;
  const opacity = clamp(getEdgeFade(progress, 0.1) * 0.86);

  return {
    left: `${left}%`,
    top: `${top}%`,
    opacity,
    transform: 'translate3d(-50%, -50%, 0)',
    transition: reducedMotion ? 'opacity 180ms ease' : 'left 68s linear, top 68s linear, opacity 900ms ease',
  };
}

function EmyDynamicDayBackground({
  daySnapshot,
  reducedMotion = false,
  variant = 'mobile',
  stableHeight,
}) {
  const isDesktop = variant === 'desktop';
  const dayState = daySnapshot?.dayState || 'afternoon';
  const weatherState = daySnapshot?.weatherState || 'normal';
  const periodProgress = Number.isFinite(daySnapshot?.periodProgress)
    ? daySnapshot.periodProgress
    : 0.5;
  const skyIndex = Number.isFinite(daySnapshot?.skyIndex)
    ? daySnapshot.skyIndex
    : 1;
  const skyGroups = isDesktop ? DAY_DYNAMIC_ASSETS.skyDesktop : DAY_DYNAMIC_ASSETS.sky;
  const skySources = skyGroups[dayState] || skyGroups.afternoon || DAY_DYNAMIC_ASSETS.sky.afternoon;
  const baseSources = isDesktop ? DAY_DYNAMIC_ASSETS.baseDesktop : DAY_DYNAMIC_ASSETS.base;
  const baseSource = baseSources[dayState] || baseSources.afternoon;
  const baseLayerStyle = BASE_LAYER_STYLES[dayState] || BASE_LAYER_STYLES.afternoon;
  const cloudSources = DAY_DYNAMIC_ASSETS.clouds[weatherState] || DAY_DYNAMIC_ASSETS.clouds.normal;
  const cloudLayouts = CLOUD_LAYOUTS[weatherState] || CLOUD_LAYOUTS.normal;
  const rainSources = isDesktop ? DAY_DYNAMIC_ASSETS.rainDesktop : DAY_DYNAMIC_ASSETS.rain;
  const rainSource = weatherState === 'rain' ? rainSources.soft : '';
  const sunStyle = useMemo(
    () => getSunStyle(dayState, periodProgress, reducedMotion),
    [dayState, periodProgress, reducedMotion]
  );
  const moonStyle = useMemo(
    () => getMoonStyle(dayState, periodProgress, reducedMotion),
    [dayState, periodProgress, reducedMotion]
  );

  const renderDynamicSceneLayer = () => (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        pointerEvents: 'none',
        contain: 'paint',
        transform: 'translateZ(0)',
      }}
    >
      <div className="absolute inset-0">
        {(isDesktop ? skySources : [skySources[skyIndex]]).filter(Boolean).map((src) => (
          <div
            key={src}
            className="absolute inset-0 h-full w-full"
            style={{
              opacity: isDesktop ? (skySources[skyIndex] === src ? 1 : 0) : 1,
              pointerEvents: 'none',
              backgroundImage: `url("${src}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center center',
              backgroundRepeat: 'no-repeat',
              transition: isDesktop && !reducedMotion ? 'opacity 900ms ease' : 'none',
              backfaceVisibility: 'hidden',
            }}
          />
        ))}
      </div>

      <div
        className="absolute z-[2] select-none"
        style={{
          ...sunStyle,
          width: isDesktop ? 'clamp(58px, 5.8vw, 116px)' : 'clamp(46px, 13vw, 72px)',
          aspectRatio: '1 / 1',
          pointerEvents: 'none',
          backgroundImage: `url("${DAY_DYNAMIC_ASSETS.sun}")`,
          backgroundSize: 'contain',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 0 18px rgba(255,214,94,0.46))',
          backfaceVisibility: 'hidden',
        }}
      />

      <div
        className="absolute z-[2] select-none"
        style={{
          ...moonStyle,
          width: isDesktop ? 'clamp(54px, 5.4vw, 108px)' : 'clamp(42px, 12vw, 66px)',
          aspectRatio: '1 / 1',
          pointerEvents: 'none',
          backgroundImage: `url("${DAY_DYNAMIC_ASSETS.moon}")`,
          backgroundSize: 'contain',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 0 16px rgba(196,213,255,0.34))',
          backfaceVisibility: 'hidden',
        }}
      />

      <div
        className="absolute inset-0 z-[4] overflow-hidden"
        style={{ pointerEvents: 'none', transform: 'translateZ(0)' }}
      >
        {cloudLayouts.map((profile) => {
          const src = cloudSources[profile.sourceIndex % Math.max(cloudSources.length, 1)];

          if (!src) return null;

          return (
            <div
              key={`${weatherState}-${profile.id}-${src}`}
              className="absolute left-0 select-none"
              style={{
                top: isDesktop ? profile.top : freezeDynamicViewportUnits(profile.top, stableHeight),
                width: profile.width,
                opacity: profile.opacity,
                '--emy-cloud-scale': isDesktop ? profile.scale * 1.45 : profile.scale,
                animation: reducedMotion
                  ? 'none'
                  : `emy-day-cloud-drift ${profile.duration}s linear infinite`,
                animationDelay: reducedMotion ? undefined : `${profile.delay}s`,
                pointerEvents: 'none',
                willChange: reducedMotion ? undefined : 'transform',
              }}
            >
              <div
                className="relative z-[2] block w-full select-none"
                style={{
                  aspectRatio: String(CLOUD_ASPECT_RATIOS[weatherState]?.[profile.sourceIndex] || 1.6),
                  pointerEvents: 'none',
                  backgroundImage: `url("${src}")`,
                  backgroundSize: 'contain',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                  transform: 'translateZ(0)',
                  backfaceVisibility: 'hidden',
                }}
              />

              {weatherState === 'rain' && profile.rain !== false && (
                <div
                  className="absolute z-[1] select-none"
                  style={{
                    left: '11%',
                    top: '48%',
                    width: '82%',
                    height: isDesktop
                      ? profile.rainHeight
                      : freezeDynamicViewportUnits(profile.rainHeight, stableHeight),
                    opacity: 0.76,
                    pointerEvents: 'none',
                    backgroundImage: `url("${rainSource}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    maskImage: 'linear-gradient(180deg, transparent 0%, #000 9%, #000 88%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 9%, #000 88%, transparent 100%)',
                    animation: reducedMotion ? 'none' : 'emy-day-rain-fall 1.45s linear infinite',
                    backfaceVisibility: 'hidden',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {rainSource && (
        <div
          className="absolute inset-0 z-[3] overflow-hidden"
          style={{
            opacity: 0.22,
            mixBlendMode: 'normal',
            pointerEvents: 'none',
            transform: 'translateZ(0)',
          }}
        >
          <div
            className="absolute inset-0 h-full w-full"
            style={{
              pointerEvents: 'none',
              backgroundImage: `url("${rainSource}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              animation: reducedMotion ? 'none' : 'emy-day-rain-fall 1.9s linear infinite',
              backfaceVisibility: 'hidden',
            }}
          />
        </div>
      )}

      <div
        className="absolute inset-0 z-[1] h-full w-full"
        style={{
          backgroundImage: `url("${baseSource}")`,
          backgroundSize: 'cover',
          backgroundPosition: baseLayerStyle.objectPosition,
          backgroundRepeat: 'no-repeat',
          transform: baseLayerStyle.transform,
          pointerEvents: 'none',
          maskImage: BASE_LAYER_MASK,
          WebkitMaskImage: BASE_LAYER_MASK,
          transition: reducedMotion ? 'none' : 'opacity 520ms ease, transform 520ms ease',
          backfaceVisibility: 'hidden',
        }}
      />
    </div>
  );

  return (
    <div
      aria-hidden="true"
      className={isDesktop
        ? 'absolute inset-0 hidden overflow-hidden md:block'
        : 'absolute inset-0 overflow-hidden md:hidden'}
      data-emy-day-state={dayState}
      data-emy-weather-state={weatherState}
      style={{
        pointerEvents: 'none',
        zIndex: 0,
        isolation: 'isolate',
        contain: 'paint',
        // Mobile soft-keyboard animation changes vh in Android WebView.
        // Use the stable pre-keyboard height supplied by Home instead.
        height: isDesktop ? undefined : (stableHeight ? `${stableHeight}px` : '100vh'),
        minHeight: isDesktop ? undefined : (stableHeight ? `${stableHeight}px` : '100vh'),
        transform: 'translateZ(0)',
      }}
    >
      <style>
        {`
          @keyframes emy-day-cloud-drift {
            from {
              transform: translate3d(calc(-130% - 20vw), 0, 0) scale(var(--emy-cloud-scale, 1));
            }
            to {
              transform: translate3d(calc(100vw + 40%), 0, 0) scale(var(--emy-cloud-scale, 1));
            }
          }

          @keyframes emy-day-rain-fall {
            from {
              transform: translate3d(0, -18px, 0);
            }
            to {
              transform: translate3d(0, 18px, 0);
            }
          }
        `}
      </style>

      {renderDynamicSceneLayer()}
    </div>
  );
}

export default React.memo(EmyDynamicDayBackground, (previous, next) =>
  previous?.daySnapshot?.key === next?.daySnapshot?.key &&
  previous.reducedMotion === next.reducedMotion &&
  previous.variant === next.variant &&
  previous.stableHeight === next.stableHeight
);
