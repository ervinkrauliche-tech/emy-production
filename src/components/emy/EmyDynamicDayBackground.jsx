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
  base: {
    morning: `${DAY_DYNAMIC_BASE}/base/basemanha.png`,
    afternoon: `${DAY_DYNAMIC_BASE}/base/basetarde.png`,
    night: `${DAY_DYNAMIC_BASE}/base/basenoite.png`,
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
};

const CLOUD_LAYOUTS = {
  clear: [],
  normal: [
    { id: 'n-1', sourceIndex: 0, top: 'clamp(-10px, -1dvh, 0px)', width: 'clamp(124px, 34vw, 154px)', opacity: 1, duration: 196, delay: -68, scale: 0.78 },
    { id: 'n-2', sourceIndex: 1, top: 'clamp(30px, 5.8dvh, 54px)', width: 'clamp(138px, 38vw, 174px)', opacity: 1, duration: 162, delay: -121, scale: 0.88 },
    { id: 'n-3', sourceIndex: 2, top: 'clamp(78px, 11dvh, 104px)', width: 'clamp(108px, 30vw, 138px)', opacity: 1, duration: 212, delay: -18, scale: 0.72 },
    { id: 'n-4', sourceIndex: 0, top: 'clamp(246px, 31dvh, 292px)', width: 'clamp(118px, 32vw, 150px)', opacity: 1, duration: 184, delay: -151, scale: 0.8 },
  ],
  cloudy: [
    { id: 'c-1', sourceIndex: 0, top: 'clamp(-30px, -4dvh, -10px)', width: 'clamp(186px, 50vw, 238px)', opacity: 1, duration: 210, delay: -58, scale: 0.88 },
    { id: 'c-2', sourceIndex: 1, top: 'clamp(-2px, 1.5dvh, 20px)', width: 'clamp(212px, 56vw, 268px)', opacity: 1, duration: 176, delay: -54, scale: 0.98 },
    { id: 'c-3', sourceIndex: 2, top: 'clamp(34px, 6.4dvh, 58px)', width: 'clamp(170px, 46vw, 218px)', opacity: 1, duration: 230, delay: -83, scale: 0.82 },
    { id: 'c-4', sourceIndex: 0, top: 'clamp(72px, 10dvh, 98px)', width: 'clamp(226px, 60vw, 286px)', opacity: 1, duration: 192, delay: -92, scale: 1 },
    { id: 'c-5', sourceIndex: 1, top: 'clamp(114px, 16dvh, 148px)', width: 'clamp(158px, 42vw, 204px)', opacity: 1, duration: 244, delay: -135, scale: 0.78 },
    { id: 'c-6', sourceIndex: 2, top: 'clamp(160px, 21dvh, 202px)', width: 'clamp(196px, 52vw, 248px)', opacity: 1, duration: 220, delay: -143, scale: 0.9 },
    { id: 'c-7', sourceIndex: 0, top: 'clamp(214px, 28dvh, 260px)', width: 'clamp(150px, 40vw, 192px)', opacity: 1, duration: 262, delay: -118, scale: 0.76 },
    { id: 'c-8', sourceIndex: 1, top: 'clamp(274px, 36dvh, 324px)', width: 'clamp(184px, 49vw, 232px)', opacity: 1, duration: 204, delay: -128, scale: 0.86 },
    { id: 'c-9', sourceIndex: 2, top: 'clamp(330px, 43dvh, 382px)', width: 'clamp(132px, 35vw, 168px)', opacity: 1, duration: 278, delay: -92, scale: 0.7 },
    { id: 'c-10', sourceIndex: 0, top: 'clamp(388px, 50dvh, 452px)', width: 'clamp(174px, 46vw, 218px)', opacity: 1, duration: 236, delay: -161, scale: 0.82 },
  ],
  rain: [
    { id: 'r-1', sourceIndex: 0, top: 'clamp(-42px, -5dvh, -18px)', width: 'clamp(330px, 88vw, 408px)', opacity: 1, duration: 190, delay: -57, scale: 1, rainHeight: 'clamp(158px, 27dvh, 232px)' },
    { id: 'r-2', sourceIndex: 1, top: 'clamp(18px, 4.2dvh, 48px)', width: 'clamp(286px, 76vw, 362px)', opacity: 1, duration: 166, delay: -55, scale: 0.94, rainHeight: 'clamp(150px, 25dvh, 222px)' },
    { id: 'r-3', sourceIndex: 2, top: 'clamp(76px, 11dvh, 112px)', width: 'clamp(314px, 82vw, 388px)', opacity: 1, duration: 218, delay: -87, scale: 0.98, rainHeight: 'clamp(146px, 24dvh, 214px)' },
    { id: 'r-4', sourceIndex: 0, top: 'clamp(138px, 18dvh, 180px)', width: 'clamp(250px, 68vw, 326px)', opacity: 1, duration: 202, delay: -101, scale: 0.86, rainHeight: 'clamp(132px, 22dvh, 198px)' },
    { id: 'r-5', sourceIndex: 1, top: 'clamp(204px, 27dvh, 252px)', width: 'clamp(292px, 78vw, 372px)', opacity: 1, duration: 232, delay: -141, scale: 0.92, rainHeight: 'clamp(142px, 23dvh, 208px)' },
    { id: 'r-6', sourceIndex: 2, top: 'clamp(278px, 36dvh, 330px)', width: 'clamp(230px, 62vw, 300px)', opacity: 1, duration: 248, delay: -167, scale: 0.8, rainHeight: 'clamp(118px, 19dvh, 178px)' },
    { id: 'r-7', sourceIndex: 0, top: 'clamp(346px, 44dvh, 402px)', width: 'clamp(264px, 70vw, 338px)', opacity: 1, duration: 214, delay: -96, scale: 0.88, rainHeight: 'clamp(128px, 21dvh, 190px)' },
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

export default function EmyDynamicDayBackground({
  daySnapshot,
  reducedMotion = false,
}) {
  const dayState = daySnapshot?.dayState || 'afternoon';
  const weatherState = daySnapshot?.weatherState || 'normal';
  const periodProgress = Number.isFinite(daySnapshot?.periodProgress)
    ? daySnapshot.periodProgress
    : 0.5;
  const skyIndex = Number.isFinite(daySnapshot?.skyIndex)
    ? daySnapshot.skyIndex
    : 1;
  const skySources = DAY_DYNAMIC_ASSETS.sky[dayState] || DAY_DYNAMIC_ASSETS.sky.afternoon;
  const baseSource = DAY_DYNAMIC_ASSETS.base[dayState] || DAY_DYNAMIC_ASSETS.base.afternoon;
  const baseLayerStyle = BASE_LAYER_STYLES[dayState] || BASE_LAYER_STYLES.afternoon;
  const cloudSources = DAY_DYNAMIC_ASSETS.clouds[weatherState] || DAY_DYNAMIC_ASSETS.clouds.normal;
  const cloudLayouts = CLOUD_LAYOUTS[weatherState] || CLOUD_LAYOUTS.normal;
  const rainSource = weatherState === 'rain' ? DAY_DYNAMIC_ASSETS.rain.medium : '';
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
    >
      <div className="absolute inset-0">
        {skySources.map((src, index) => (
          <img
            key={src}
            src={src}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            draggable="false"
            style={{
              opacity: index === skyIndex ? 1 : 0,
              transition: reducedMotion ? 'none' : 'opacity 900ms ease',
            }}
          />
        ))}
      </div>

      <img
        src={DAY_DYNAMIC_ASSETS.sun}
        alt=""
        className="absolute z-[2] w-[clamp(46px,13vw,72px)] select-none"
        draggable="false"
        style={{
          ...sunStyle,
          filter: 'drop-shadow(0 0 18px rgba(255,214,94,0.46))',
        }}
      />

      <img
        src={DAY_DYNAMIC_ASSETS.moon}
        alt=""
        className="absolute z-[2] w-[clamp(42px,12vw,66px)] select-none"
        draggable="false"
        style={{
          ...moonStyle,
          filter: 'drop-shadow(0 0 16px rgba(196,213,255,0.34))',
        }}
      />

      <div className="absolute inset-0 z-[3] overflow-hidden">
        {cloudLayouts.map((profile) => {
          const src = cloudSources[profile.sourceIndex % Math.max(cloudSources.length, 1)];

          if (!src) return null;

          return (
            <div
              key={`${weatherState}-${profile.id}-${src}`}
              className="absolute left-0 select-none"
              style={{
                top: profile.top,
                width: profile.width,
                opacity: profile.opacity,
                '--emy-cloud-scale': profile.scale,
                animation: reducedMotion
                  ? 'none'
                  : `emy-day-cloud-drift ${profile.duration}s linear infinite`,
                animationDelay: reducedMotion ? undefined : `${profile.delay}s`,
                willChange: reducedMotion ? undefined : 'transform',
              }}
            >
              <img
                src={src}
                alt=""
                className="relative z-[2] block w-full select-none"
                draggable="false"
                style={{
                  filter: weatherState === 'rain'
                    ? 'drop-shadow(0 12px 18px rgba(10,14,24,0.30))'
                    : undefined,
                }}
              />

              {weatherState === 'rain' && (
                <img
                  src={DAY_DYNAMIC_ASSETS.rain.medium}
                  alt=""
                  className="absolute z-[1] select-none"
                  draggable="false"
                  style={{
                    left: '11%',
                    top: '48%',
                    width: '82%',
                    height: profile.rainHeight,
                    objectFit: 'cover',
                    opacity: 1,
                    filter: 'saturate(0.68) brightness(0.84) contrast(1.22)',
                    maskImage: 'linear-gradient(180deg, transparent 0%, #000 9%, #000 88%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 9%, #000 88%, transparent 100%)',
                    animation: reducedMotion ? 'none' : 'emy-day-rain-fall 1.45s linear infinite',
                    willChange: reducedMotion ? undefined : 'transform',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {rainSource && (
        <div
          className="absolute inset-0 z-[4] overflow-hidden"
          style={{
            opacity: 0.44,
            mixBlendMode: 'normal',
          }}
        >
          <img
            src={rainSource}
            alt=""
            className="absolute inset-0 h-[110%] w-full object-cover"
            draggable="false"
            style={{
              filter: 'saturate(0.68) brightness(0.76) contrast(1.14)',
              animation: reducedMotion ? 'none' : 'emy-day-rain-fall 1.9s linear infinite',
              willChange: reducedMotion ? undefined : 'transform',
            }}
          />
        </div>
      )}

      <img
        src={baseSource}
        alt=""
        className="absolute inset-0 z-[1] h-full w-full object-cover"
        draggable="false"
        style={{
          objectPosition: baseLayerStyle.objectPosition,
          transform: baseLayerStyle.transform,
          maskImage: BASE_LAYER_MASK,
          WebkitMaskImage: BASE_LAYER_MASK,
          transition: reducedMotion ? 'none' : 'opacity 520ms ease, transform 520ms ease',
        }}
      />
    </div>
  );

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden md:hidden"
      data-emy-day-state={dayState}
      data-emy-weather-state={weatherState}
      style={{ pointerEvents: 'none', zIndex: 0 }}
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
