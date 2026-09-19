const buildLayerConfig = (layers, config) => Object.fromEntries(
  layers.map((layer) => [layer, config]),
);

const EMY_V2_THINKING_LAYERS = [
  'manha-pose-pensando.png',
  'manha-braco-pensando.png',
  'tarde-pose-pensando.png',
  'tarde-braco-pensando.png',
  'noite-pose-pensando.png',
  'noite-braco-pensando.png',
];

const EMY_V2_POSE_LAYERS = [
  'manha-pose-principal.png',
  'manha-pose-ideia.png',
  'manha-braco-ideia.png',
  'manha-pose-explicando.png',
  'manha-braco-explicando-esq.png',
  'manha-braco-explicando-dir.png',
  'manha-pose-tchau.png',
  'manha-braco-tchau.png',
  'tarde-pose-principal.png',
  'tarde-pose-ideia.png',
  'tarde-braco-ideia.png',
  'tarde-pose-explicando.png',
  'tarde-braco-explicando-esq.png',
  'tarde-braco-explicando-dir.png',
  'tarde-pose-tchau.png',
  'tarde-braco-tchau.png',
  'noite-pose-principal.png',
  'noite-pose-ideia.png',
  'noite-braco-ideia.png',
  'noite-pose-explicando.png',
  'noite-braco-explicando-esq.png',
  'noite-braco-explicando-dir.png',
  'noite-pose-tchau.png',
  'noite-braco-tchau.png',
  'noite-pose-entediada.png',
  'noite-entediada-braco-apoiado-frente.png',
  'noite-entediada-braco-apoiado-esq.png',
];

const EMY_V2_ACCESSORY_LAYERS = [
  'colar-sparks.png',
  'colar-insight.png',
  'colar-mind.png',
];

const EMY_V2_BORED_LAYERS = [
  'noite-pose-entediada.png',
  'noite-entediada-braco-apoiado-frente.png',
  'noite-entediada-braco-apoiado-esq.png',
  'noite-entediada-cabelo-atras.png',
  'noite-entediada-franja-atras.png',
  'noite-entediada-rosto.png',
  'noite-entediada-sobrancelha-principal.png',
  'noite-entediada-nariz.png',
  'noite-entediada-olho-principal-esq-branco.png',
  'noite-entediada-olho-principal-esq-cilios.png',
  'noite-entediada-olho-principal-esq-iris.png',
  'noite-entediada-olho-principal-dir-branco.png',
  'noite-entediada-olho-principal-dir-cilios.png',
  'noite-entediada-olho-principal-dir-iris.png',
  'noite-entediada-boca-triste.png',
  'noite-entediada-franja-frente.png',
  'noite-entediada-franja-esq.png',
  'noite-entediada-franja-dir.png',
];

const EMY_V2_HEAD_BLINK_ZONES = {
  mobile: {
    left: { left: 0.18, right: 0.43, top: 0.01, bottom: 0.18 },
    middle: { left: 0.43, right: 0.57, top: 0.01, bottom: 0.18 },
    right: { left: 0.57, right: 0.82, top: 0.01, bottom: 0.18 },
  },
  desktop: {
    left: { left: 0.18, right: 0.43, top: 0.01, bottom: 0.18 },
    middle: { left: 0.43, right: 0.57, top: 0.01, bottom: 0.18 },
    right: { left: 0.57, right: 0.82, top: 0.01, bottom: 0.18 },
  },
  mascotPreview: {
    left: { left: 0.39, right: 0.47, top: 0.13, bottom: 0.21 },
    middle: { left: 0.47, right: 0.53, top: 0.13, bottom: 0.21 },
    right: { left: 0.53, right: 0.61, top: 0.13, bottom: 0.21 },
  },
};

export const emyLive2DModel = {
  live2dComposite: {
    enabled: false,
    basePath: '/emy/live2d/emy1',
    model: '/emy/live2d/emy1/emy1.model3.json',
    cubismCore: '/vendor/live2d/live2dcubismcore.min.js',
    layout: {
      mobile: {
        x: 0,
        y: 0,
        scale: 1,
      },
      desktop: {
        x: 0,
        y: 0,
        scale: 1,
      },
    },
    layers: {
      backHair: {
        src: 'cabeloatras.png',
        layout: {
          mobile: {
            x: -3,
            y: 268,
            scale: 1.11,
          },
          desktop: {
            x: -4,
            y: 381,
            scale: 1.2,
          },
        },
      },
      body: {
        src: 'emyposes/principal.png',
        layout: {
          mobile: {
            x: -1,
            y: 857,
            scale: 1.84,
          },
          desktop: {
            x: -1,
            y: 1081,
            scale: 1.64,
          },
        },
      },
      head: {
        layout: {
          mobile: {
            x: 13,
            y: -162,
            scale: 0.87,
          },
          desktop: {
            x: -193,
            y: -457,
            scale: 1.46,
          },
        },
      },
    },
    mouseFollow: {
      enabled: true,
      modes: ['desktop'],
      smoothing: 0.13,
      clickLook: {
        enabled: true,
        modes: ['mobile'],
        holdMs: 2100,
        intensity: 1.35,
        mobileIntensity: 0.28,
      },
    },
    animation: {
      blink: {
        enabled: true,
        minDelay: 2600,
        maxDelay: 5200,
        duration: 150,
      },
      mouth: {
        enabled: true,
        closed: 0,
        minOpen: 0.16,
        maxOpen: 0.72,
      },
    },
  },
  pngRemix: {
    enabled: true,
    basePath: '/emy/pngremix/emyreal/emy-v2',
    project: '/emy/pngremix/emyreal/emy-v2/projects/emy-tarde.pngRemix',
    // One global bored pose for every time of day. It intentionally keeps the
    // authored night/pajama outfit even when the current room is morning or afternoon.
    globalPoses: {
      bored: {
        assetBasePath: '/emy/pngremix/emyreal/entediada',
        body: 'pose.png',
        backLayers: ['cabelo-atras.png'],
        faceLayers: [
          'rosto.png',
          'sobrancelha-principal.png',
          'nariz.png',
          'olho-esq-branco.png',
          'olho-esq-iris.png',
          'olho-esq-cilios.png',
          'olho-dir-branco.png',
          'olho-dir-iris.png',
          'olho-dir-cilios.png',
          'boca-triste.png',
        ],
        frontLayers: ['franja-atras.png', 'franja.png', 'franja-esq.png'],
        armLayers: ['braco-esq.png', 'braco-dir.png'],
        topHairLayers: ['franja-dir.png'],
        sleepEyeLayers: ['olho-fechado-esq.png', 'olho-fechado-dir.png'],
        useOwnHead: true,
        alignment: { x: 0, y: 0 },
      },
    },
    dayStates: {
      morning: {
        project: '/emy/pngremix/emyreal/emy-v2/projects/emy-manha.pngRemix',
        body: 'manha-pose-principal.png',
        poses: {
          default: {
            body: 'manha-pose-principal.png',
            alignment: {
              x: 0,
              y: -8,
            },
          },
          thinking: {
            body: 'manha-pose-pensando.png',
            frontLayers: ['manha-braco-pensando.png'],
            look: {
              x: -0.34,
              y: -0.42,
            },
            layerOffsets: {
              'olho-principal-esq-iris.png': { xPercent: -0.08, yPercent: -0.1 },
              'olho-principal-dir-iris.png': { xPercent: -0.08, yPercent: -0.1 },
            },
            alignment: {
              x: 0,
              y: 0,
            },
          },
          idea: {
            body: 'manha-pose-ideia.png',
            frontLayers: ['manha-braco-ideia.png'],
            look: {
              x: 0.18,
              y: -0.34,
            },
            alignment: {
              x: 0,
              y: -20,
            },
          },
          explaining: {
            body: 'manha-pose-explicando.png',
            frontLayers: ['manha-braco-explicando-esq.png', 'manha-braco-explicando-dir.png'],
          },
          waving: {
            body: 'manha-pose-tchau.png',
            alignment: {
              x: 0,
              y: 8,
            },
            frontLayers: ['manha-braco-tchau.png'],
          },
        },
        scene: '/emy/scenes/manha.png',
        sceneDesktop: '/emy/scenes/manhapc.png',
      },
      afternoon: {
        project: '/emy/pngremix/emyreal/emy-v2/projects/emy-tarde.pngRemix',
        body: 'tarde-pose-principal.png',
        poses: {
          default: {
            body: 'tarde-pose-principal.png',
            alignment: {
              x: 0,
              y: -8,
            },
          },
          thinking: {
            body: 'tarde-pose-pensando.png',
            frontLayers: ['tarde-braco-pensando.png'],
            look: {
              x: -0.34,
              y: -0.42,
            },
            layerOffsets: {
              'olho-principal-esq-iris.png': { xPercent: -0.08, yPercent: -0.1 },
              'olho-principal-dir-iris.png': { xPercent: -0.08, yPercent: -0.1 },
            },
            alignment: {
              x: 0,
              y: 0,
            },
          },
          idea: {
            body: 'tarde-pose-ideia.png',
            frontLayers: ['tarde-braco-ideia.png'],
            look: {
              x: 0.18,
              y: -0.34,
            },
            alignment: {
              x: 0,
              y: -20,
            },
          },
          explaining: {
            body: 'tarde-pose-explicando.png',
            frontLayers: ['tarde-braco-explicando-esq.png', 'tarde-braco-explicando-dir.png'],
            alignment: {
              x: 0,
              y: -18,
            },
          },
          waving: {
            body: 'tarde-pose-tchau.png',
            alignment: {
              x: 0,
              y: -20,
            },
            frontLayers: ['tarde-braco-tchau.png'],
          },
        },
        scene: '/emy/scenes/tarde.png',
        sceneDesktop: '/emy/scenes/tardepc.png',
      },
      night: {
        project: '/emy/pngremix/emyreal/emy-v2/projects/emy-noite.pngRemix',
        body: 'noite-pose-principal.png',
        poses: {
          default: {
            body: 'noite-pose-principal.png',
            alignment: {
              x: 0,
              y: -8,
            },
          },
          thinking: {
            body: 'noite-pose-pensando.png',
            frontLayers: ['noite-braco-pensando.png'],
            look: {
              x: -0.34,
              y: -0.42,
            },
            layerOffsets: {
              'olho-principal-esq-iris.png': { xPercent: -0.08, yPercent: -0.1 },
              'olho-principal-dir-iris.png': { xPercent: -0.08, yPercent: -0.1 },
            },
            alignment: {
              x: 0,
              y: 0,
            },
          },
          idea: {
            body: 'noite-pose-ideia.png',
            frontLayers: ['noite-braco-ideia.png'],
            look: {
              x: 0.18,
              y: -0.34,
            },
            alignment: {
              x: 0,
              y: -20,
            },
          },
          explaining: {
            body: 'noite-pose-explicando.png',
            frontLayers: ['noite-braco-explicando-esq.png', 'noite-braco-explicando-dir.png'],
          },
          waving: {
            body: 'noite-pose-tchau.png',
            alignment: {
              x: 0,
              y: -16,
            },
            frontLayers: ['noite-braco-tchau.png'],
          },
          bored: {
            // Dedicated ENTEDIADA.pngRemix assets. These are intentionally
            // independent from the manhã/tarde/noite rig.
            assetBasePath: '/emy/pngremix/emyreal/entediada',
            body: 'pose.png',
            backLayers: [
              'cabelo-atras.png',
            ],
            faceLayers: [
              'rosto.png',
              'sobrancelha-principal.png',
              'nariz.png',
              'olho-esq-branco.png',
              'olho-esq-iris.png',
              'olho-esq-cilios.png',
              'olho-dir-branco.png',
              'olho-dir-iris.png',
              'olho-dir-cilios.png',
              'boca-triste.png',
            ],
            // Hair/fringe stays in front of the face, but the arms are
            // a separate top-most group so they can overlap the input capsule.
            frontLayers: [
              // Rear/top fringe closes the visible gap at the crown and must
              // render above the face/body hair, while remaining below arms.
              'franja-atras.png',
              'franja.png',
              // Left fringe stays behind the arms.
              'franja-esq.png',
            ],
            armLayers: [
              'braco-esq.png',
              'braco-dir.png',
            ],
            topHairLayers: [
              // Right fringe remains above the arms.
              'franja-dir.png',
            ],
            sleepEyeLayers: [
              'olho-fechado-esq.png',
              'olho-fechado-dir.png',
            ],
            useOwnHead: true,
            alignment: {
              x: 0,
              y: 0,
            },
          },
        },
        scene: '/emy/scenes/noite.png',
        sceneDesktop: '/emy/scenes/noitepc.png',
      },
    },
    personalityAccessories: {
      sparks: 'colar-sparks.png',
      insight: 'colar-insight.png',
      mind: 'colar-mind.png',
    },
    posePersonalityAccessories: {
      thinking: {
        sparks: 'colar-sparks.png',
        insight: 'colar-insight.png',
        mind: 'colar-mind.png',
      },
      bored: {
        sparks: 'noite-entediada-colar-sparks.png',
        insight: 'noite-entediada-colar-insight.png',
        mind: 'noite-entediada-colar-mind.png',
      },
    },
    layerAlignment: {
      sourceSize: {
        width: 1024,
        height: 2000,
      },
      layers: {
        ...buildLayerConfig(EMY_V2_THINKING_LAYERS, { x: 1, y: -6 }),
        ...buildLayerConfig(EMY_V2_POSE_LAYERS, { x: 0, y: 0 }),
                ...buildLayerConfig(EMY_V2_BORED_LAYERS, { x: 0, y: 0 }),
...buildLayerConfig(EMY_V2_ACCESSORY_LAYERS, { x: 0, y: -14 }),
      },
    },
    layout: {
      mobile: {
        x: 10,
        y: 732,
        scale: 2.27,
      },
      desktop: {
        x: -467,
        y: 1406,
        scale: 3.32,
      },
      mascotPreview: {
        x: 0,
        y: 0,
        scale: 1,
      },
    },
    stateSymbol: {
      mobile: {
        left: '59%',
        top: '6%',
        scale: 1,
      },
      desktop: {
        left: '58%',
        top: '6%',
        scale: 1.08,
      },
    },
    headBlinkZones: EMY_V2_HEAD_BLINK_ZONES,
    bodyReactionHitArea: {
      mobile: {
        left: 0.08,
        right: 0.92,
        top: 0.1,
        bottom: 0.98,
      },
      desktop: {
        left: 0.18,
        right: 0.82,
        top: 0.34,
        bottom: 0.98,
      },
      mascotPreview: {
        left: 0.32,
        right: 0.68,
        top: 0.28,
        bottom: 0.76,
      },
    },
    playDragHitArea: {
      mobile: {
        left: 0.08,
        right: 0.92,
        top: 0.08,
        bottom: 0.98,
      },
      desktop: {
        left: 0.08,
        right: 0.92,
        top: 0.08,
        bottom: 0.98,
      },
    },
    hairPhysics: {
      enabled: false,
      mascotEnabled: true,
      mascotMultiplier: 3,
      modes: ['mobile', 'desktop'],
      maxProgress: 0.7,
      layers: {
        'cabelo-atras.png': { x: -2.1, y: 0.35, rotate: -0.12, tapY: 0.9, tapRotate: 0.03 },
        'franja-frente.png': { x: -1.1, y: 0.15, rotate: -0.08, tapY: 0.42, tapRotate: 0.02 },
        'franja-esq.png': { x: -1.35, y: 0.18, rotate: -0.1, tapY: 0.5, tapRotate: 0.02 },
        'franja-dir.png': { x: -1.35, y: 0.18, rotate: -0.1, tapY: 0.5, tapRotate: -0.02 },
        'franja-atras.png': { x: -1.1, y: 0.15, rotate: -0.08, tapY: 0.42, tapRotate: 0.02 },
        'colar-sparks.png': { x: -1.2, y: 0.08, rotate: -0.04, tapY: 0.8, tapRotate: 0.02 },
        'colar-insight.png': { x: -1.2, y: 0.08, rotate: -0.04, tapY: 0.8, tapRotate: 0.02 },
        'colar-mind.png': { x: -1.2, y: 0.08, rotate: -0.04, tapY: 0.8, tapRotate: 0.02 },
      },
    },
    idleMotion: {
      enabled: true,
      modes: ['mobile', 'desktop', 'mascotPreview'],
      mobileMultiplier: 1,
      desktopMultiplier: 1.18,
      mascotPreviewMultiplier: 0.92,
      layers: {
        'cabelo-atras.png': { x: 0.75, y: 0.35, rotate: 0.06 },
        ...buildLayerConfig(EMY_V2_POSE_LAYERS, { x: 0.16, y: 0.62, rotate: 0.01 }),
        ...buildLayerConfig(EMY_V2_THINKING_LAYERS, { x: 0.16, y: 0.62, rotate: 0.01 }),
        ...buildLayerConfig(EMY_V2_ACCESSORY_LAYERS, { x: 0.16, y: 0.62, rotate: 0.01 }),
        'rosto.png': { x: 0.22, y: 0.38, rotate: 0.02 },
        'sobrancelha-principal.png': { x: 0.22, y: 0.38, rotate: 0.02 },
        'nariz.png': { x: 0.22, y: 0.38, rotate: 0.02 },
        'franja-frente.png': { x: 0.65, y: 0.3, rotate: 0.05 },
        'franja-esq.png': { x: 0.8, y: 0.32, rotate: 0.06 },
        'franja-dir.png': { x: 0.8, y: 0.32, rotate: 0.06 },
        'franja-atras.png': { x: 0.65, y: 0.3, rotate: 0.05 },
      },
    },
    mouseFollow: {
      enabled: true,
      modes: ['desktop', 'mascotPreview'],
      smoothing: 0.13,
      smoothingByMode: {
        mascotPreview: 0.18,
      },
      mobileMotionMultiplier: 3.1,
      desktopMotionMultiplier: 1.55,
      mascotPreviewMotionMultiplier: 2.65,
      lookOrigin: {
        mobile: { x: 0.5, y: 0.24 },
        desktop: { x: 0.5, y: 0.24 },
        mascotPreview: { x: 0.5, y: 0.19 },
      },
      lookRange: {
        mascotPreview: { x: 0.24, y: 0.22 },
      },
      clickLook: {
        enabled: true,
        modes: ['mobile'],
        holdMs: 2100,
        intensity: 1.35,
        mobileIntensity: 0.42,
      },
      layerOffsets: {},
      layers: {
        'cabelo-atras.png': { x: 1.4, y: 1.55 },
        ...buildLayerConfig(EMY_V2_POSE_LAYERS, { x: 0.6, y: 0.72 }),
        ...buildLayerConfig(EMY_V2_THINKING_LAYERS, { x: 0.6, y: 0.72 }),
        ...buildLayerConfig(EMY_V2_ACCESSORY_LAYERS, { x: 0.6, y: 0.72 }),
        'rosto.png': { x: 1.8, y: 1.8 },
        'olho-principal-esq-branco.png': { x: 1.8, y: 1.8 },
        'olho-principal-dir-branco.png': { x: 1.8, y: 1.8 },
        'olho-principal-esq-cilios.png': { x: 1.8, y: 1.8 },
        'olho-principal-dir-cilios.png': { x: 1.8, y: 1.8 },
        'olho-principal-esq-iris.png': { x: 2.8, y: 2.55 },
        'olho-principal-dir-iris.png': { x: 2.8, y: 2.55 },
        'sobrancelha-principal.png': { x: 1.8, y: 1.8 },
        'nariz.png': { x: 1.8, y: 1.8 },
        'boca-fechada.png': { x: 1.8, y: 1.8 },
        'boca-aberta.png': { x: 1.8, y: 1.8 },
        'boca-o.png': { x: 1.8, y: 1.8 },
        'boca-sorri-lado.png': { x: 1.8, y: 1.8 },
        'boca-distorcida.png': { x: 1.8, y: 1.8 },
        'boca-triste.png': { x: 1.8, y: 1.8 },
        'olho-fechado-esq.png': { x: 1.8, y: 1.8 },
        'olho-fechado-dir.png': { x: 1.8, y: 1.8 },
        'franja-frente.png': { x: 1.6, y: 1.75 },
        'franja-esq.png': { x: 1.6, y: 1.75 },
        'franja-dir.png': { x: 1.6, y: 1.75 },
        'franja-atras.png': { x: 1.6, y: 1.75 },
      },
      modeLayers: {
        mascotPreview: {
          'rosto.png': { x: 2.45, y: 2.65 },
          'olho-principal-esq-branco.png': { x: 2.45, y: 2.65 },
          'olho-principal-dir-branco.png': { x: 2.45, y: 2.65 },
          'olho-principal-esq-cilios.png': { x: 2.45, y: 2.65 },
          'olho-principal-dir-cilios.png': { x: 2.45, y: 2.65 },
          'olho-principal-esq-iris.png': { x: 5.0, y: 5.2 },
          'olho-principal-dir-iris.png': { x: 5.0, y: 5.2 },
          'sobrancelha-principal.png': { x: 2.45, y: 2.65 },
          'nariz.png': { x: 2.45, y: 2.65 },
          'boca-fechada.png': { x: 2.45, y: 2.65 },
          'boca-aberta.png': { x: 2.45, y: 2.65 },
          'boca-o.png': { x: 2.45, y: 2.65 },
          'boca-sorri-lado.png': { x: 2.45, y: 2.65 },
          'boca-distorcida.png': { x: 2.45, y: 2.65 },
          'boca-triste.png': { x: 2.45, y: 2.65 },
          'olho-fechado-esq.png': { x: 2.45, y: 2.65 },
          'olho-fechado-dir.png': { x: 2.45, y: 2.65 },
          'franja-frente.png': { x: 1.95, y: 2.1 },
          'franja-esq.png': { x: 1.95, y: 2.1 },
          'franja-dir.png': { x: 1.95, y: 2.1 },
          'franja-atras.png': { x: 1.95, y: 2.1 },
        },
      },
    },
    layers: {
      back: [
        'cabelo-atras.png',
      ],
      face: [
        'rosto.png',
        'nariz.png',
        'sobrancelha-principal.png',
      ],
      eyesOpen: [
        'olho-principal-esq-branco.png',
        'olho-principal-dir-branco.png',
        'olho-principal-esq-iris.png',
        'olho-principal-dir-iris.png',
        'olho-principal-esq-cilios.png',
        'olho-principal-dir-cilios.png',
      ],
      mouthClosed: 'boca-fechada.png',
      mouthOpen: 'boca-aberta.png',
      mouthShapes: {
        closed: 'boca-fechada.png',
        open: 'boca-aberta.png',
        round: 'boca-o.png',
        smile: 'boca-sorri-lado.png',
        twist: 'boca-distorcida.png',
        sad: 'boca-triste.png',
      },
      eyesClosed: [
        'olho-fechado-esq.png',
        'olho-fechado-dir.png',
      ],
      front: [
        'franja-esq.png',
        'franja-dir.png',
        'franja-frente.png',
        'franja-atras.png',
      ],
    },
  },
};
