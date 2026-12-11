/**
 * Data-driven narrative & mission definition for Operation: Dead Horizon.
 * Protagonist: Vanguard-1 | Overwatch: Commander Reyes | Scientist: Dr. Elena Vance.
 */

export const SPEAKERS = {
  reyes: {
    id: 'reyes',
    name: 'CMDR. REYES',
    role: 'OVERWATCH',
    color: '#ffae42'
  },
  vance: {
    id: 'vance',
    name: 'DR. ELENA VANCE',
    role: 'ST. JUDE BIO-LAB',
    color: '#4cc9f0'
  }
};

export const STAGE_STORY = {
  city_1: {
    objective: 'Clear 4th Ave blockade & secure street intel',
    intelId: 'intel_1_1',
    intelTitle: 'Evacuation Order 7B',
    intelText: 'City grid failed 36 hours after Kestrel-9 airborne release. Convoy diverted to Midtown.',
    radio: {
      intro: { speaker: 'reyes', text: 'Vanguard-1, carrier rails are live. Push down 4th Ave and locate Dr. Vance’s beacon.' },
      checkpoint: { speaker: 'reyes', text: 'Halfway through Dead Sector. Watch those side alleys—infected are herding toward the noise.' },
      boss: { speaker: 'reyes', text: 'Heavy contact ahead! Clear the Armored Enforcer before the rail locks down.' }
    }
  },
  city_2: {
    objective: 'Traverse Midtown parking deck & collapsed underpass',
    intelId: 'intel_1_2',
    intelTitle: 'Underpass Maintenance Log',
    intelText: 'Power rerouted to St. Jude underground core; infected draw toward residual heat.',
    radio: {
      intro: { speaker: 'reyes', text: 'Cutting through Midtown Parking. Keep your aim tight around blind corners.' },
      checkpoint: { speaker: 'vance', text: 'Vanguard-1? If you read me—Kestrel-9 accelerates muscle density. Aim for the head!' },
      boss: { speaker: 'reyes', text: 'Multiple Tanks blocking the tunnel exit. Use the fuel drums if you see them!' }
    }
  },
  city_3: {
    objective: 'Defeat the Riot Brute & recover Midtown extraction key',
    intelId: 'intel_1_3',
    intelTitle: 'Riot Squad Blackbox',
    intelText: 'Squad 4 fell at Metro Plaza. Riot Brute absorbed ballistic rounds—target exposed bio-cores.',
    radio: {
      intro: { speaker: 'reyes', text: 'Metro Plaza is dead ahead. Take down the Riot Brute and we clear the city perimeter.' },
      checkpoint: { speaker: 'vance', text: 'That brute wears police kevlar. Shoot the glowing trauma cores on its chest and shoulder.' },
      boss: { speaker: 'reyes', text: 'Riot Brute spotted! Light up those glowing weak points, Vanguard-1!' },
      clear: { speaker: 'reyes', text: 'Sector clear! Breacher Shotgun authorized for your arsenal. Moving toward Hollow Oaks.' }
    }
  },
  suburbs_1: {
    objective: 'Sweep Elm Street perimeter for survivor signals',
    intelId: 'intel_2_1',
    intelTitle: 'Suburban Quarantine Flyer',
    intelText: 'Mandatory shelter-in-place failed within 12 hours as feral Runners breached fences.',
    radio: {
      intro: { speaker: 'vance', text: 'My research team tried escaping through Hollow Oaks. Look for my encrypted drive.' },
      checkpoint: { speaker: 'reyes', text: 'Runners in the yards—don’t let them close the distance.' },
      boss: { speaker: 'reyes', text: 'Heavy bio-signature in the cul-de-sac. Put it down.' }
    }
  },
  suburbs_2: {
    objective: 'Bypass the school bus pileup & neutralize Spitter nests',
    intelId: 'intel_2_2',
    intelTitle: 'School Bus Evacuation Manifest',
    intelText: 'Last civilian convoy stalled here; bile-mutated infected emerged from nearby storm drains.',
    radio: {
      intro: { speaker: 'vance', text: 'Watch for Spitters—shoot their acid globs mid-air or hit the glowing green sacs!' },
      checkpoint: { speaker: 'reyes', text: 'Bus barricade bypassed. Stay sharp around the strip-mall alleys.' },
      boss: { speaker: 'vance', text: 'Spitter brood defending the lot. Clear them before we reach the gate.' }
    }
  },
  suburbs_3: {
    objective: 'Break the Oakwood Evacuation Gate siege',
    intelId: 'intel_2_3',
    intelTitle: 'Military Reroute Transmission',
    intelText: 'Blackwood Outpost sealed all civilian gates at 0400 under Containment Protocol Crimson.',
    radio: {
      intro: { speaker: 'reyes', text: 'Oakwood Gate is locked tight. Clear the plaza horde so the rail ram can punch through.' },
      checkpoint: { speaker: 'vance', text: 'I’m inside Blackwood’s backup relay—hurry, the sub-level reactor is destabilizing.' },
      boss: { speaker: 'reyes', text: 'Massive Brute guarding the gate! Take it out!' },
      clear: { speaker: 'reyes', text: 'Gate breached! M4A1 Carbine unlocked. Heading into Blackwood Forest.' }
    }
  },
  military_1: {
    objective: 'Push up the Misty Logging Trail to the outer fence',
    intelId: 'intel_3_1',
    intelTitle: 'Perimeter Recon Tape',
    intelText: 'Outpost sentries reported bioluminescent fog moving uphill from the hospital vents.',
    radio: {
      intro: { speaker: 'reyes', text: 'Entering Blackwood forest road. Visibility is dropping—watch the tree line.' },
      checkpoint: { speaker: 'vance', text: 'The pathogen mutated in military test subjects here. Expect armored infected.' },
      boss: { speaker: 'reyes', text: 'Armored squad blocking the trailhead. Neutralize them.' }
    }
  },
  military_2: {
    objective: 'Cross the Humvee motor pool & floodlit bunker tunnel',
    intelId: 'intel_3_2',
    intelTitle: 'Subject Zero Transport Order',
    intelText: 'Specimen Zero transferred from Blackwood Vault 2 to St. Jude Sub-Level Lab 72 hours ago.',
    radio: {
      intro: { speaker: 'reyes', text: 'Motor pool ahead. Shoot the fuel barrels near clusters to conserve ammo.' },
      checkpoint: { speaker: 'vance', text: 'They moved Subject Zero beneath St. Jude Hospital! The bunker tunnel leads straight there.' },
      boss: { speaker: 'reyes', text: 'Heavy Enforcer inside the tunnel mouth—drop it!' }
    }
  },
  military_3: {
    objective: 'Destroy the Armored Juggernaut at Command Gate',
    intelId: 'intel_3_3',
    intelTitle: 'Commandant Final Log',
    intelText: 'Juggernaut prototype exoskeleton fused with infected host. Only core shots penetrate.',
    radio: {
      intro: { speaker: 'reyes', text: 'Inner Command Gate ahead. Expect maximum resistance.' },
      checkpoint: { speaker: 'vance', text: 'Almost through the checkpoint. Stay alive—I’m unlocking the hospital elevator shaft.' },
      boss: { speaker: 'reyes', text: 'Armored Juggernaut inbound! Target the molten chest & shoulder cores!' },
      clear: { speaker: 'reyes', text: 'Juggernaut down! MP5K Vector SMG unlocked. Descending to St. Jude Bio-Lab.' }
    }
  },
  hospital_1: {
    objective: 'Fight through St. Jude Emergency Triage Wing',
    intelId: 'intel_4_1',
    intelTitle: 'ER Triage Chart 09',
    intelText: 'First Kestrel-9 patients exhibited hyper-aggression and phototaxis toward surgical lamps.',
    radio: {
      intro: { speaker: 'vance', text: 'Welcome to St. Jude, Vanguard-1. Stay on the automated gurney rail into Triage.' },
      checkpoint: { speaker: 'reyes', text: 'Corridors are tight here—switch to SMG or Shotgun if they swarm.' },
      boss: { speaker: 'vance', text: 'Bio-hazard Tank blocking the elevator bay!' }
    }
  },
  hospital_2: {
    objective: 'Survive the Quarantine Sub-Level & stabilize power',
    intelId: 'intel_4_2',
    intelTitle: 'Containment Breach Report',
    intelText: 'Bio-vats ruptured when backup generators surged; Subject Zero broke free.',
    radio: {
      intro: { speaker: 'vance', text: 'Sub-level containment vats are leaking. Watch for Spitter volleys down the hall!' },
      checkpoint: { speaker: 'reyes', text: 'Core chamber is one level below you. Keep pushing!' },
      boss: { speaker: 'vance', text: 'Two Armored Tanks guarding the airlock—clear them!' }
    }
  },
  hospital_3: {
    objective: 'Terminate Subject Zero // Bio-Titan in Containment Core',
    intelId: 'intel_4_3',
    intelTitle: 'Project Dead Horizon Dossier',
    intelText: 'Subject Zero is the origin host of Kestrel-9. Terminating it halts neural swarm synchronization.',
    radio: {
      intro: { speaker: 'vance', text: 'This is it—the Containment Core. Subject Zero is right ahead.' },
      checkpoint: { speaker: 'reyes', text: 'Final airlock open. Give it everything you have, Vanguard-1!' },
      boss: { speaker: 'vance', text: 'Subject Zero has emerged! Destroy its glowing bio-cores before it overwhelms the room!' },
      clear: { speaker: 'reyes', text: 'Subject Zero terminated! Outbreak signal collapsing. Extraction inbound—good work, Vanguard-1!' }
    }
  }
};
