export const WEAPONS = {
  pistol: {
    id: 'pistol',
    name: 'M9 Tactical',
    shortName: 'M9 PISTOL',
    slotIndex: 0,
    damage: 30,
    headshotMult: 2.3,
    fireRateMs: 240,
    auto: false,
    magSize: 12,
    reloadTimeMs: 1150,
    pellets: 1,
    spread: 0.008,
    staggerPower: 0.45,
    pierce: 1,
    unlockRequirement: 'Starter Sidearm',
    description: 'Reliable 9mm tactical sidearm with crisp accuracy and fast reload.',
    color: '#5ec8ff'
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 Breacher',
    shortName: 'SHOTGUN',
    slotIndex: 1,
    damage: 19,
    headshotMult: 1.75,
    fireRateMs: 760,
    auto: false,
    magSize: 8,
    reloadTimeMs: 1850,
    pellets: 7,
    spread: 0.055,
    staggerPower: 1.0,
    pierce: 1,
    unlockRequirement: 'Clear Chapter 1 or 1,200 Survival Pts',
    description: '12-gauge pump-action shotgun. Devastating spread and heavy knockback at close range.',
    color: '#ff9d47'
  },
  rifle: {
    id: 'rifle',
    name: 'M4A1 Carbine',
    shortName: 'ASSAULT RIFLE',
    slotIndex: 2,
    damage: 25,
    headshotMult: 2.1,
    fireRateMs: 115,
    auto: true,
    magSize: 30,
    reloadTimeMs: 1650,
    pellets: 1,
    spread: 0.016,
    staggerPower: 0.35,
    pierce: 1,
    unlockRequirement: 'Clear Chapter 2 or 3,000 Survival Pts',
    description: 'Full-auto tactical rifle built for shredding approaching hordes.',
    color: '#7cff6b'
  },
  smg: {
    id: 'smg',
    name: 'MP5K Vector',
    shortName: 'TACTICAL SMG',
    slotIndex: 3,
    damage: 18,
    headshotMult: 2.0,
    fireRateMs: 78,
    auto: true,
    magSize: 40,
    reloadTimeMs: 1280,
    pellets: 1,
    spread: 0.024,
    staggerPower: 0.25,
    pierce: 1,
    unlockRequirement: 'Clear Chapter 3 or 5,500 Survival Pts',
    description: 'Ultra-high fire rate submachine gun that melts fast Runners and Spitters.',
    color: '#ffd166'
  },
  magnum: {
    id: 'magnum',
    name: '.50 Apex Magnum',
    shortName: 'HEAVY MAGNUM',
    slotIndex: 4,
    damage: 95,
    headshotMult: 2.6,
    fireRateMs: 560,
    auto: false,
    magSize: 7,
    reloadTimeMs: 1900,
    pellets: 1,
    spread: 0.004,
    staggerPower: 1.35,
    pierce: 2,
    unlockRequirement: 'Clear Chapter 4 or 8,500 Survival Pts',
    description: 'Armor-piercing heavy caliber cannon. Penetrates two targets and shatters Tank armor.',
    color: '#ff5277'
  }
};

export const WEAPON_ORDER = ['pistol', 'shotgun', 'rifle', 'smg', 'magnum'];

export const ZOMBIE_TYPES = {
  walker: {
    id: 'walker',
    label: 'Walker',
    maxHp: 75,
    speed: 2.0,
    damage: 12,
    attackRange: 2.35,
    attackCooldownMs: 1450,
    score: 100,
    scale: 1.0,
    isBoss: false
  },
  runner: {
    id: 'runner',
    label: 'Runner',
    maxHp: 55,
    speed: 4.85,
    damage: 10,
    attackRange: 2.2,
    attackCooldownMs: 950,
    score: 150,
    scale: 0.96,
    isBoss: false
  },
  tank: {
    id: 'tank',
    label: 'Tank',
    maxHp: 310,
    speed: 1.35,
    damage: 24,
    attackRange: 2.75,
    attackCooldownMs: 1850,
    score: 350,
    scale: 1.38,
    isBoss: false
  },
  spitter: {
    id: 'spitter',
    label: 'Bile Spitter',
    maxHp: 90,
    speed: 1.85,
    damage: 14,
    attackRange: 14.0,
    attackCooldownMs: 3200,
    score: 210,
    scale: 1.04,
    isBoss: false
  },
  boss_brute: {
    id: 'boss_brute',
    label: 'Riot Brute',
    maxHp: 850,
    speed: 1.65,
    damage: 28,
    attackRange: 3.1,
    attackCooldownMs: 1900,
    score: 1200,
    scale: 1.72,
    isBoss: true
  },
  boss_juggernaut: {
    id: 'boss_juggernaut',
    label: 'Armored Juggernaut',
    maxHp: 1250,
    speed: 1.75,
    damage: 30,
    attackRange: 3.2,
    attackCooldownMs: 1800,
    score: 1800,
    scale: 1.85,
    isBoss: true
  },
  boss_titan: {
    id: 'boss_titan',
    label: 'Subject Zero // Bio-Titan',
    maxHp: 1750,
    speed: 1.9,
    damage: 34,
    attackRange: 3.4,
    attackCooldownMs: 1750,
    score: 3000,
    scale: 2.05,
    isBoss: true
  }
};

export const CHAPTERS = [
  {
    id: 'city',
    index: 1,
    title: 'Chapter 1: Dead Sector',
    subtitle: 'Abandoned City Streets',
    environment: 'city',
    difficulty: 'Normal',
    rewardWeapon: 'shotgun',
    description:
      'Battle through 4th Avenue, midtown alleys, highway underpasses, and wrecked parking yards before confronting the Riot Brute at Metro Plaza.',
    fogColor: '#222b38',
    skyTop: '#161e2b',
    skyBottom: '#3a4659',
    accent: '#ff7b3b',
    levels: [
      {
        id: 'city_1',
        chapterId: 'city',
        levelNumber: 1,
        code: '1-1',
        title: '4th Avenue Collapse',
        subtitle: 'Streets, Alleys & T-Junction',
        difficultyMult: 0.95,
        routeLength: 6,
        pool: ['gentle_turn_left', 'narrow_alley', 't_junction', 'blocked_bypass', 'gentle_turn_right'],
        miniBoss: 'tank',
        boss: null,
        description: 'Weave around abandoned taxis and service alleys to clear the 4th Ave blockade.'
      },
      {
        id: 'city_2',
        chapterId: 'city',
        levelNumber: 2,
        code: '1-2',
        title: 'Midtown Underpass',
        subtitle: 'Parking Yard, Corners & Tunnel',
        difficultyMult: 1.08,
        routeLength: 6,
        pool: ['parking_lot', 'sharp_corner_left', 'tunnel_underpass', 'sharp_corner_right', 'blocked_bypass'],
        miniBoss: 'tank',
        boss: null,
        description: 'Cut through an overrun parking deck and push through the collapsed highway tunnel.'
      },
      {
        id: 'city_3',
        chapterId: 'city',
        levelNumber: 3,
        code: '1-3',
        title: 'Metro Plaza Siege',
        subtitle: 'Plaza Showdown // Riot Brute',
        difficultyMult: 1.18,
        routeLength: 6,
        pool: ['t_junction', 'narrow_alley', 'gentle_turn_right', 'parking_lot', 'blocked_bypass'],
        miniBoss: 'spitter',
        boss: 'boss_brute',
        description: 'Fight across downtown intersections to defeat the Riot Brute at Metro Plaza.'
      }
    ]
  },
  {
    id: 'suburbs',
    index: 2,
    title: 'Chapter 2: Hollow Oaks',
    subtitle: 'Destroyed Suburban Neighbourhood',
    environment: 'suburbs',
    difficulty: 'Moderate',
    rewardWeapon: 'rifle',
    description:
      'Navigate winding cul-de-sacs, backyard alleys, school-bus barricades, and overrun neighbourhood yards teeming with Runners and Spitters.',
    fogColor: '#292c34',
    skyTop: '#1b202b',
    skyBottom: '#4d3e3e',
    accent: '#e0a458',
    levels: [
      {
        id: 'suburbs_1',
        chapterId: 'suburbs',
        levelNumber: 1,
        code: '2-1',
        title: 'Elm Street Perimeter',
        subtitle: 'Winding Roads & Backyard Alleys',
        difficultyMult: 1.15,
        routeLength: 6,
        pool: ['gentle_turn_right', 'narrow_alley', 'blocked_bypass', 'gentle_turn_left', 't_junction'],
        miniBoss: 'tank',
        boss: null,
        description: 'Sweep past boarded homes and flank routes as Feral Runners emerge from yards.'
      },
      {
        id: 'suburbs_2',
        chapterId: 'suburbs',
        levelNumber: 2,
        code: '2-2',
        title: 'School Bus Pileup',
        subtitle: 'Shopping Lot, Corners & Bypass',
        difficultyMult: 1.25,
        routeLength: 6,
        pool: ['parking_lot', 'sharp_corner_right', 'blocked_bypass', 'narrow_alley', 'sharp_corner_left'],
        miniBoss: 'spitter',
        boss: null,
        description: 'Detour around a wrecked school bus convoy through strip-mall alleys and parking lots.'
      },
      {
        id: 'suburbs_3',
        chapterId: 'suburbs',
        levelNumber: 3,
        code: '2-3',
        title: 'Oakwood Evacuation Gate',
        subtitle: 'Final Quarantine Breach',
        difficultyMult: 1.35,
        routeLength: 7,
        pool: ['t_junction', 'gentle_turn_left', 'tunnel_underpass', 'parking_lot', 'sharp_corner_right'],
        miniBoss: 'tank',
        boss: 'boss_brute',
        description: 'Break through multi-directional cul-de-sac hordes and shatter the evacuation gate siege.'
      }
    ]
  },
  {
    id: 'military',
    index: 3,
    title: 'Chapter 3: Blackwood Outpost',
    subtitle: 'Dark Forest & Military Facility',
    environment: 'military',
    difficulty: 'Hard',
    rewardWeapon: 'smg',
    description:
      'Traverse misty logging roads, fortified bunker tunnels, Humvee motor pools, and watchtower checkpoints guarded by the Armored Juggernaut.',
    fogColor: '#1b2b25',
    skyTop: '#0f1c16',
    skyBottom: '#294235',
    accent: '#4cd97b',
    levels: [
      {
        id: 'military_1',
        chapterId: 'military',
        levelNumber: 1,
        code: '3-1',
        title: 'Misty Logging Trail',
        subtitle: 'Forest Bends & Forward Roadblock',
        difficultyMult: 1.35,
        routeLength: 6,
        pool: ['gentle_turn_left', 'gentle_turn_right', 'blocked_bypass', 'sharp_corner_left', 't_junction'],
        miniBoss: 'tank',
        boss: null,
        description: 'Navigate winding pine trails where infected soldiers ambush from timber cover.'
      },
      {
        id: 'military_2',
        chapterId: 'military',
        levelNumber: 2,
        code: '3-2',
        title: 'Motor Pool & Bunker Tunnel',
        subtitle: 'Humvee Yard & Underground Passage',
        difficultyMult: 1.48,
        routeLength: 7,
        pool: ['parking_lot', 'tunnel_underpass', 'narrow_alley', 'sharp_corner_right', 'blocked_bypass'],
        miniBoss: 'tank',
        boss: null,
        description: 'Cross the ruined Humvee depot and survive the floodlit bunker tunnel.'
      },
      {
        id: 'military_3',
        chapterId: 'military',
        levelNumber: 3,
        code: '3-3',
        title: 'Command Gate // Juggernaut',
        subtitle: 'Compound Crossfire & Boss Arena',
        difficultyMult: 1.6,
        routeLength: 7,
        pool: ['t_junction', 'narrow_alley', 'parking_lot', 'tunnel_underpass', 'gentle_turn_left'],
        miniBoss: 'spitter',
        boss: 'boss_juggernaut',
        description: 'Breach the inner compound and bring down the Armored Juggernaut.'
      }
    ]
  },
  {
    id: 'hospital',
    index: 4,
    title: 'Chapter 4: St. Jude Bio-Lab',
    subtitle: 'Abandoned Hospital & Research Wing',
    environment: 'hospital',
    difficulty: 'Nightmare',
    rewardWeapon: 'magnum',
    description:
      'Fight through ambulance bays, winding triage corridors, sub-level bio-tunnels, and containment chambers to terminate Subject Zero.',
    fogColor: '#202630',
    skyTop: '#131720',
    skyBottom: '#332838',
    accent: '#ff476f',
    levels: [
      {
        id: 'hospital_1',
        chapterId: 'hospital',
        levelNumber: 1,
        code: '4-1',
        title: 'Emergency Triage Wing',
        subtitle: 'Ambulance Bay & Ward Corners',
        difficultyMult: 1.55,
        routeLength: 6,
        pool: ['parking_lot', 'narrow_alley', 'sharp_corner_left', 't_junction', 'blocked_bypass'],
        miniBoss: 'tank',
        boss: null,
        description: 'Enter through the overrun ER bay and clear gurney-choked hospital corridors.'
      },
      {
        id: 'hospital_2',
        chapterId: 'hospital',
        levelNumber: 2,
        code: '4-2',
        title: 'Quarantine Sub-Level',
        subtitle: 'Bio-Tunnels & Containment Labs',
        difficultyMult: 1.72,
        routeLength: 7,
        pool: ['tunnel_underpass', 'sharp_corner_right', 'narrow_alley', 't_junction', 'gentle_turn_left'],
        miniBoss: 'tank',
        boss: null,
        description: 'Descend into the hazard-lit research sector crawling with Spitters and Armored Tanks.'
      },
      {
        id: 'hospital_3',
        chapterId: 'hospital',
        levelNumber: 3,
        code: '4-3',
        title: 'Containment Core // Subject Zero',
        subtitle: 'Final Bio-Titan Confrontation',
        difficultyMult: 1.88,
        routeLength: 7,
        pool: ['tunnel_underpass', 't_junction', 'narrow_alley', 'sharp_corner_left', 'blocked_bypass'],
        miniBoss: 'spitter',
        boss: 'boss_titan',
        description: 'Storm the central bio-containment vault and destroy Subject Zero.'
      }
    ]
  }
];

export const ALL_CAMPAIGN_LEVELS = CHAPTERS.flatMap((ch) =>
  ch.levels.map((lvl, idx) => ({
    ...lvl,
    chapterIndex: ch.index,
    chapterTitle: ch.title,
    environment: ch.environment,
    fogColor: ch.fogColor,
    accent: ch.accent,
    rewardWeapon: idx === ch.levels.length - 1 ? ch.rewardWeapon : null
  }))
);

export const SURVIVAL_ARENAS = [
  {
    id: 'city_plaza',
    name: 'Metro Plaza',
    environment: 'city',
    description: 'Open intersection surrounded by wrecked vehicles and flickering streetlamps.',
    accent: '#ff7b3b'
  },
  {
    id: 'military_gate',
    name: 'Blackwood Checkpoint',
    environment: 'military',
    description: 'Floodlit military bunker perimeter in the pine forest.',
    accent: '#4cd97b'
  },
  {
    id: 'lab_courtyard',
    name: 'Bio-Lab Containment Hall',
    environment: 'hospital',
    description: 'Hazard-lit research bay with narrow flanks and aggressive waves.',
    accent: '#ff476f'
  }
];

export const DEFAULT_SETTINGS = {
  masterVolume: 0.75,
  sfxVolume: 0.85,
  ambientVolume: 0.45,
  graphicsQuality: 'medium',
  showFps: true,
  aimSensitivityX: 1.15,
  aimSensitivityY: 1.05,
  aimSmoothing: 0.25,
  aimDeadZone: 0.14,
  invertY: false,
  haptics: true,
  mouseFallback: true
};
