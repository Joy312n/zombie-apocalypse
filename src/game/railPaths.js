import * as THREE from 'three';

/**
 * Defines smooth spline paths, natural turns, and scripted combat encounters
 * for all 4 Campaign Chapters and the Survival Arenas.
 * Waypoints are routed cleanly around road vehicles, barriers, and obstacles.
 */

export function getChapterRailConfig(chapterId) {
  switch (chapterId) {
    case 'city': {
      const points = [
        new THREE.Vector3(0, 1.72, 18),
        new THREE.Vector3(0.8, 1.72, 0),
        new THREE.Vector3(0.4, 1.72, -14),
        new THREE.Vector3(-1.4, 1.72, -32),
        new THREE.Vector3(1.2, 1.72, -52),
        new THREE.Vector3(0.6, 1.72, -76),
        new THREE.Vector3(1.0, 1.72, -100),
        new THREE.Vector3(-0.6, 1.72, -124),
        new THREE.Vector3(0, 1.72, -146)
      ];
      return {
        curve: new THREE.CatmullRomCurve3(points),
        moveSpeed: 5.4,
        encounters: [
          {
            id: 'city_1',
            t: 0.16,
            title: '4th Ave Barricade',
            lookOffset: new THREE.Vector3(-0.8, 1.3, -15),
            spawns: [
              { type: 'walker', offset: [-3.2, -12], delay: 0 },
              { type: 'walker', offset: [2.6, -14], delay: 0.4 },
              { type: 'walker', offset: [0, -16], delay: 1.0 },
              { type: 'runner', offset: [-1.8, -17], delay: 1.6 }
            ]
          },
          {
            id: 'city_2',
            t: 0.42,
            title: 'Wrecked Intersection',
            lookOffset: new THREE.Vector3(1.5, 1.3, -16),
            spawns: [
              { type: 'runner', offset: [3.2, -18], delay: 0 },
              { type: 'walker', offset: [-2.8, -15], delay: 0.5 },
              { type: 'runner', offset: [-3.5, -20], delay: 1.4 },
              { type: 'walker', offset: [1.5, -17], delay: 2.0 },
              { type: 'walker', offset: [0.5, -13], delay: 2.5 }
            ]
          },
          {
            id: 'city_3',
            t: 0.69,
            title: 'Storefront Ambush',
            lookOffset: new THREE.Vector3(-1.4, 1.4, -16),
            spawns: [
              { type: 'tank', offset: [0, -17], delay: 0.2 },
              { type: 'walker', offset: [-3.2, -14], delay: 0.8 },
              { type: 'spitter', offset: [3.6, -19], delay: 1.3 },
              { type: 'runner', offset: [-2.2, -21], delay: 2.2 },
              { type: 'runner', offset: [2.8, -21], delay: 2.8 }
            ]
          },
          {
            id: 'city_boss',
            t: 0.92,
            title: 'Metro Plaza // Riot Brute',
            lookOffset: new THREE.Vector3(0, 1.6, -18),
            isBossEncounter: true,
            spawns: [
              { type: 'boss_brute', offset: [0, -19], delay: 0.3 },
              { type: 'walker', offset: [-3.8, -16], delay: 1.5 },
              { type: 'walker', offset: [3.4, -15], delay: 2.6 },
              { type: 'runner', offset: [-2.8, -20], delay: 4.5 }
            ]
          }
        ]
      };
    }

    case 'suburbs': {
      const points = [
        new THREE.Vector3(0, 1.72, 18),
        new THREE.Vector3(0.5, 1.72, -4),
        new THREE.Vector3(1.8, 1.72, -28),
        new THREE.Vector3(1.6, 1.72, -52),
        new THREE.Vector3(-1.2, 1.72, -82),
        new THREE.Vector3(-0.6, 1.72, -112),
        new THREE.Vector3(0, 1.72, -138)
      ];
      return {
        curve: new THREE.CatmullRomCurve3(points),
        moveSpeed: 5.5,
        encounters: [
          {
            id: 'sub_1',
            t: 0.18,
            title: 'Elm Street Driveways',
            lookOffset: new THREE.Vector3(1.2, 1.2, -15),
            spawns: [
              { type: 'walker', offset: [-2.8, -14], delay: 0 },
              { type: 'walker', offset: [2.2, -13], delay: 0.6 },
              { type: 'runner', offset: [3.4, -19], delay: 1.2 },
              { type: 'walker', offset: [-1.2, -16], delay: 1.8 }
            ]
          },
          {
            id: 'sub_2',
            t: 0.46,
            title: 'Abandoned School Bus',
            lookOffset: new THREE.Vector3(-1.5, 1.3, -15),
            spawns: [
              { type: 'runner', offset: [-2.5, -18], delay: 0 },
              { type: 'runner', offset: [2.8, -18], delay: 0.7 },
              { type: 'spitter', offset: [0.5, -17], delay: 1.2 },
              { type: 'walker', offset: [-1.8, -14], delay: 1.8 },
              { type: 'walker', offset: [2.5, -15], delay: 2.3 }
            ]
          },
          {
            id: 'sub_3',
            t: 0.73,
            title: 'Overgrown Cul-de-Sac',
            lookOffset: new THREE.Vector3(1.0, 1.4, -16),
            spawns: [
              { type: 'tank', offset: [1.5, -17], delay: 0.2 },
              { type: 'spitter', offset: [-3.2, -18], delay: 0.9 },
              { type: 'runner', offset: [-2.2, -20], delay: 1.8 },
              { type: 'walker', offset: [2.6, -15], delay: 2.3 },
              { type: 'walker', offset: [0, -16], delay: 3.0 }
            ]
          },
          {
            id: 'sub_4',
            t: 0.93,
            title: 'Evacuation Gate Horde',
            lookOffset: new THREE.Vector3(0, 1.4, -17),
            spawns: [
              { type: 'tank', offset: [-2.4, -17], delay: 0.2 },
              { type: 'tank', offset: [2.4, -18], delay: 0.8 },
              { type: 'runner', offset: [0, -21], delay: 1.5 },
              { type: 'spitter', offset: [-3.5, -19], delay: 2.1 },
              { type: 'runner', offset: [3.2, -20], delay: 3.0 },
              { type: 'walker', offset: [-1, -14], delay: 3.6 }
            ]
          }
        ]
      };
    }

    case 'military': {
      const points = [
        new THREE.Vector3(0, 1.72, 18),
        new THREE.Vector3(-1.4, 1.72, -6),
        new THREE.Vector3(-2.0, 1.72, -32),
        new THREE.Vector3(0.4, 1.72, -58),
        new THREE.Vector3(1.4, 1.72, -90),
        new THREE.Vector3(-0.4, 1.72, -120),
        new THREE.Vector3(0, 1.72, -146)
      ];
      return {
        curve: new THREE.CatmullRomCurve3(points),
        moveSpeed: 5.6,
        encounters: [
          {
            id: 'mil_1',
            t: 0.16,
            title: 'Blackwood Logging Trail',
            lookOffset: new THREE.Vector3(-1.0, 1.3, -15),
            spawns: [
              { type: 'runner', offset: [-3.2, -17], delay: 0 },
              { type: 'walker', offset: [2.6, -14], delay: 0.5 },
              { type: 'walker', offset: [0.8, -13], delay: 1.1 },
              { type: 'runner', offset: [3.2, -19], delay: 1.7 },
              { type: 'spitter', offset: [-2.5, -18], delay: 2.2 }
            ]
          },
          {
            id: 'mil_2',
            t: 0.44,
            title: 'Perimeter Wire Breach',
            lookOffset: new THREE.Vector3(1.2, 1.3, -15),
            spawns: [
              { type: 'tank', offset: [0, -16], delay: 0.2 },
              { type: 'runner', offset: [-3.2, -19], delay: 0.9 },
              { type: 'runner', offset: [3.2, -19], delay: 1.4 },
              { type: 'spitter', offset: [-2.2, -18], delay: 2.1 },
              { type: 'walker', offset: [2, -14], delay: 2.8 }
            ]
          },
          {
            id: 'mil_3',
            t: 0.72,
            title: 'Motor Pool Yard',
            lookOffset: new THREE.Vector3(-1.2, 1.4, -16),
            spawns: [
              { type: 'tank', offset: [-2.4, -17], delay: 0.2 },
              { type: 'spitter', offset: [3.2, -18], delay: 0.8 },
              { type: 'runner', offset: [0, -21], delay: 1.4 },
              { type: 'walker', offset: [2.6, -15], delay: 2.0 },
              { type: 'runner', offset: [-2.8, -20], delay: 2.9 }
            ]
          },
          {
            id: 'mil_boss',
            t: 0.93,
            title: 'Bunker Gate // Armored Juggernaut',
            lookOffset: new THREE.Vector3(0, 1.6, -18),
            isBossEncounter: true,
            spawns: [
              { type: 'boss_juggernaut', offset: [0, -19], delay: 0.3 },
              { type: 'runner', offset: [-3.4, -19], delay: 1.6 },
              { type: 'spitter', offset: [3.4, -18], delay: 2.8 },
              { type: 'walker', offset: [0.5, -15], delay: 4.0 }
            ]
          }
        ]
      };
    }

    case 'hospital':
    default: {
      const points = [
        new THREE.Vector3(0, 1.72, 18),
        new THREE.Vector3(0.4, 1.72, -6),
        new THREE.Vector3(1.6, 1.72, -32),
        new THREE.Vector3(1.4, 1.72, -62),
        new THREE.Vector3(-1.2, 1.72, -92),
        new THREE.Vector3(0, 1.72, -122),
        new THREE.Vector3(0, 1.72, -146)
      ];
      return {
        curve: new THREE.CatmullRomCurve3(points),
        moveSpeed: 5.2,
        encounters: [
          {
            id: 'hosp_1',
            t: 0.17,
            title: 'Emergency Triage Lobby',
            lookOffset: new THREE.Vector3(0.6, 1.3, -15),
            spawns: [
              { type: 'walker', offset: [-2.4, -14], delay: 0 },
              { type: 'walker', offset: [2.0, -13], delay: 0.5 },
              { type: 'runner', offset: [2.8, -18], delay: 1.2 },
              { type: 'spitter', offset: [-2.8, -17], delay: 1.8 }
            ]
          },
          {
            id: 'hosp_2',
            t: 0.45,
            title: 'Quarantine Ward B',
            lookOffset: new THREE.Vector3(-1.0, 1.3, -15),
            spawns: [
              { type: 'tank', offset: [0.5, -16], delay: 0.2 },
              { type: 'walker', offset: [-2.6, -14], delay: 0.8 },
              { type: 'walker', offset: [2.6, -14], delay: 1.2 },
              { type: 'runner', offset: [-1.5, -19], delay: 2.0 },
              { type: 'spitter', offset: [3.0, -18], delay: 2.6 }
            ]
          },
          {
            id: 'hosp_3',
            t: 0.72,
            title: 'Containment Corridor',
            lookOffset: new THREE.Vector3(0, 1.4, -16),
            spawns: [
              { type: 'tank', offset: [-2.4, -17], delay: 0.2 },
              { type: 'spitter', offset: [3.0, -18], delay: 0.8 },
              { type: 'runner', offset: [-2.8, -20], delay: 1.4 },
              { type: 'runner', offset: [2.4, -20], delay: 2.1 },
              { type: 'walker', offset: [0, -15], delay: 2.9 }
            ]
          },
          {
            id: 'hosp_boss',
            t: 0.93,
            title: 'Sub-Level Lab // Subject Zero',
            lookOffset: new THREE.Vector3(0, 1.7, -18),
            isBossEncounter: true,
            spawns: [
              { type: 'boss_titan', offset: [0, -19], delay: 0.3 },
              { type: 'spitter', offset: [-3.2, -18], delay: 1.8 },
              { type: 'runner', offset: [3.2, -19], delay: 3.0 },
              { type: 'walker', offset: [-1.8, -14], delay: 4.5 },
              { type: 'runner', offset: [-2.8, -20], delay: 6.0 }
            ]
          }
        ]
      };
    }
  }
}

export function getSurvivalVantage(arenaId) {
  switch (arenaId) {
    case 'military_gate':
      return {
        environment: 'military',
        pos: new THREE.Vector3(0, 1.75, -112),
        lookAt: new THREE.Vector3(0, 1.45, -135)
      };
    case 'lab_courtyard':
      return {
        environment: 'hospital',
        pos: new THREE.Vector3(0, 1.75, -114),
        lookAt: new THREE.Vector3(0, 1.5, -136)
      };
    case 'city_plaza':
    default:
      return {
        environment: 'city',
        pos: new THREE.Vector3(0.5, 1.75, -115),
        lookAt: new THREE.Vector3(0, 1.5, -138)
      };
  }
}
