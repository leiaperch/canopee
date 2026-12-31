// Réglages d'animation par modèle
export const RIG = {
  lion: { headBob: 0.04, maxNeck: 1 }, lioness: { headBob: 0.04, maxNeck: 1 }, tiger: { headBob: 0.04, maxNeck: 1, tailDroop: 0.55 },
  jaguar: { headBob: 0.04, maxNeck: 1, neckUp: 0.35 }, elephant: { trunk: true, stride: 0.6, lift: 0.08, lieK: 0.75 },
  giraffe: { stride: 0.6, headBob: 0.03, sleepNeck: 0.3 }, zebra: { neckUp: 0.35 }, donkey: { tailDroop: 1.25 },
  camel: { tailDroop: 1.3, stride: 0.65 }, bactrian: { tailDroop: 1.3, stride: 0.65 }, deer: { neckUp: 0.75 }, goat: {},
  rhino: { stride: 0.6, lift: 0.09 }, hippo: { maxNeck: 1, stride: 0.7, lift: 0.1 }, gorilla: { stride: 0.55, lift: 0.1, lieK: 0.25 },
  alligator: { slither: true, stride: 0.45, lift: 0.08, headBob: 0, sleepNeck: 0.05, grazeY: 0.2, lieK: 0.35, tailSwing: 0.06 },
  tortoise: { stride: 0.5, headBob: 0.02, sleepNeck: 0.1, lieK: 0.3 }, lemur: { tailSwing: 0.1 }, macaque: { lieK: 0.5 },
  panda: { maxNeck: 1, stride: 0.7 }, polarbear: { stride: 0.65 }, redpanda: { tailSwing: 0.08 }, fox: {}, tapir: {}, capybara: { sleepNeck: 0.3 },
  penguin: { waddle: 0.13, stride: 0.9, lift: 0.3, tailSwing: 0.02, headBob: 0.02, swimPitch: 1.3 },
  flamingo: { mirrorLeg: true, stride: 0.55, headBob: 0.12, tailSwing: 0.02 },
  peacock: { stride: 0.8, headBob: 0.14, tailSwing: 0.03 }, meerkat: { stride: 1.6, lift: 0.3, lean: 0.55, hop: 0.12, tailSwing: 0.05 },
  macaw: { fold: [1.25, -0.1, -0.5], flap: 11, perchPitch: 0.6, tailSwing: 0.02 },
};
