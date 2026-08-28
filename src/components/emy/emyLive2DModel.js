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
    basePath: '/emy/pngremix/emyreal/pngsparaemy',
    project: '/emy/pngremix/emyreal/tardeposeprincipal.pngRemix',
    dayStates: {
      morning: {
        project: '/emy/pngremix/emyreal/manhaposeprincipal.pngRemix',
        body: 'manha (1).png',
        poses: {
          default: {
            body: 'manha (1).png',
            alignment: {
              x: 0,
              y: -8,
            },
          },
          thinking: {
            body: 'pensandomanha.png',
            frontLayers: ['braçomanha.png'],
            alignment: {
              x: 6,
              y: -12,
            },
          },
        },
        scene: '/emy/scenes/manha.png',
        sceneDesktop: '/emy/scenes/manhapc.png',
      },
      afternoon: {
        project: '/emy/pngremix/emyreal/tardeposeprincipal.pngRemix',
        body: 'casual.png',
        poses: {
          default: {
            body: 'casual.png',
            alignment: {
              x: 0,
              y: -8,
            },
          },
          thinking: {
            body: 'pensandotarde.png',
            frontLayers: ['braçotarde (1).png'],
            alignment: {
              x: 4,
              y: 4,
            },
          },
        },
        scene: '/emy/scenes/tarde.png',
        sceneDesktop: '/emy/scenes/tardepc.png',
      },
      night: {
        project: '/emy/pngremix/emyreal/noiteposeprincipal.pngRemix',
        body: 'pijama.png',
        poses: {
          default: {
            body: 'pijama.png',
            alignment: {
              x: 0,
              y: -8,
            },
          },
          thinking: {
            body: 'pensandonoite.png',
            frontLayers: ['braçonoite.png'],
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
      sparks: 'colarspark.png',
      insight: 'colarinsight.png',
      mind: 'colarmind.png',
    },
    posePersonalityAccessories: {
      thinking: {
        sparks: 'colarspark.png',
        insight: 'colarinsight.png',
        mind: 'colarmind.png',
      },
    },
    layerAlignment: {
      sourceSize: {
        width: 1024,
        height: 2000,
      },
      layers: {
        'pensandomanha.png': { x: -8, y: 14 },
        'pensandotarde.png': { x: -4, y: 8 },
        'pensandonoite.png': { x: 1, y: -6 },
        'braçomanha.png': { x: -8, y: 14 },
        'braçotarde (1).png': { x: -4, y: 8 },
        'braçonoite.png': { x: 1, y: -6 },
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
    },
    headBlinkZones: {
      mobile: {
        left: {
          left: 0.18,
          right: 0.43,
          top: 0.01,
          bottom: 0.18,
        },
        middle: {
          left: 0.43,
          right: 0.57,
          top: 0.01,
          bottom: 0.18,
        },
        right: {
          left: 0.57,
          right: 0.82,
          top: 0.01,
          bottom: 0.18,
        },
      },
      desktop: {
        left: {
          left: 0.18,
          right: 0.43,
          top: 0.01,
          bottom: 0.18,
        },
        middle: {
          left: 0.43,
          right: 0.57,
          top: 0.01,
          bottom: 0.18,
        },
        right: {
          left: 0.57,
          right: 0.82,
          top: 0.01,
          bottom: 0.18,
        },
      },
    },
    bodyReactionHitArea: {
      mobile: {
        left: 0.28,
        right: 0.72,
        top: 0.44,
        bottom: 0.98,
      },
      desktop: {
        left: 0.28,
        right: 0.72,
        top: 0.44,
        bottom: 0.98,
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
      enabled: true,
      modes: ['mobile', 'desktop'],
      maxProgress: 0.7,
      layers: {
        'cabeloatras.png': { x: -2.1, y: 0.35, rotate: -0.12, tapY: 0.9, tapRotate: 0.03 },
        'franjafranja.png': { x: -1.1, y: 0.15, rotate: -0.08, tapY: 0.42, tapRotate: 0.02 },
        'franjaesq.png': { x: -1.35, y: 0.18, rotate: -0.1, tapY: 0.5, tapRotate: 0.02 },
        'franjadir.png': { x: -1.35, y: 0.18, rotate: -0.1, tapY: 0.5, tapRotate: -0.02 },
        'franja.png': { x: -1.1, y: 0.15, rotate: -0.08, tapY: 0.42, tapRotate: 0.02 },
        'colarspark.png': { x: -1.2, y: 0.08, rotate: -0.04, tapY: 0.8, tapRotate: 0.02 },
        'colarinsight.png': { x: -1.2, y: 0.08, rotate: -0.04, tapY: 0.8, tapRotate: 0.02 },
        'colarmind.png': { x: -1.2, y: 0.08, rotate: -0.04, tapY: 0.8, tapRotate: 0.02 },
      },
    },
    idleMotion: {
      enabled: true,
      modes: ['mobile', 'desktop'],
      mobileMultiplier: 1,
      desktopMultiplier: 1.18,
      layers: {
        'cabeloatras.png': { x: 0.75, y: 0.35, rotate: 0.06 },
        'manha (1).png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'pensandomanha.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'braçomanha.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'casual.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'pensandotarde.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'braçotarde (1).png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'pijama.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'pensandonoite.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'braçonoite.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'colarspark.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'colarinsight.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'colarmind.png': { x: 0.16, y: 0.62, rotate: 0.01 },
        'rosto.png': { x: 0.22, y: 0.38, rotate: 0.02 },
        'sombrancelha.png': { x: 0.22, y: 0.38, rotate: 0.02 },
        'nariz.png': { x: 0.22, y: 0.38, rotate: 0.02 },
        'franjafranja.png': { x: 0.65, y: 0.3, rotate: 0.05 },
        'franjaesq.png': { x: 0.8, y: 0.32, rotate: 0.06 },
        'franjadir.png': { x: 0.8, y: 0.32, rotate: 0.06 },
        'franja.png': { x: 0.65, y: 0.3, rotate: 0.05 },
      },
    },
    mouseFollow: {
      enabled: true,
      modes: ['desktop'],
      smoothing: 0.13,
      mobileMotionMultiplier: 3.1,
      desktopMotionMultiplier: 1.55,
      clickLook: {
        enabled: true,
        modes: ['mobile'],
        holdMs: 2100,
        intensity: 1.35,
        mobileIntensity: 0.42,
      },
      layerOffsets: {
        'fechadoesq.png': { x: 0, y: 0, yPercent: -7.75 },
        'fechadodir.png': { x: 0, y: 0, yPercent: -7.75 },
      },
      layers: {
        'cabeloatras.png': { x: 1.4, y: 0.8 },
        'manha (1).png': { x: 0.6, y: 0.3 },
        'pensandomanha.png': { x: 0.6, y: 0.3 },
        'braçomanha.png': { x: 0.6, y: 0.3 },
        'casual.png': { x: 0.6, y: 0.3 },
        'pensandotarde.png': { x: 0.6, y: 0.3 },
        'braçotarde (1).png': { x: 0.6, y: 0.3 },
        'pijama.png': { x: 0.6, y: 0.3 },
        'pensandonoite.png': { x: 0.6, y: 0.3 },
        'braçonoite.png': { x: 0.6, y: 0.3 },
        'colarspark.png': { x: 0.6, y: 0.3 },
        'colarinsight.png': { x: 0.6, y: 0.3 },
        'colarmind.png': { x: 0.6, y: 0.3 },
        'rosto.png': { x: 1.8, y: 1.1 },
        'brancoesquerda.png': { x: 1.8, y: 1.1 },
        'brancodireita.png': { x: 1.8, y: 1.1 },
        'irisesquerda.png': { x: 2.8, y: 1.4 },
        'irisdireita.png': { x: 2.8, y: 1.4 },
        'sombrancelha.png': { x: 1.8, y: 1.1 },
        'nariz.png': { x: 1.8, y: 1.1 },
        'bocafechada.png': { x: 1.8, y: 1.1 },
        'bocaaberta.png': { x: 1.8, y: 1.1 },
        'fechadoesq.png': { x: 1.8, y: 1.1 },
        'fechadodir.png': { x: 1.8, y: 1.1 },
        'franjafranja.png': { x: 1.6, y: 1 },
        'franjaesq.png': { x: 1.6, y: 1 },
        'franjadir.png': { x: 1.6, y: 1 },
        'franja.png': { x: 1.6, y: 1 },
      },
    },
    layers: {
      back: [
        'cabeloatras.png',
      ],
      face: [
        'rosto.png',
        'sombrancelha.png',
        'nariz.png',
      ],
      eyesOpen: [
        'brancoesquerda.png',
        'brancodireita.png',
        'irisesquerda.png',
        'irisdireita.png',
      ],
      mouthClosed: 'bocafechada.png',
      mouthOpen: 'bocaaberta.png',
      eyesClosed: [
        'fechadoesq.png',
        'fechadodir.png',
      ],
      front: [
        'franjafranja.png',
        'franjaesq.png',
        'franjadir.png',
        'franja.png',
      ],
    },
  },
};
