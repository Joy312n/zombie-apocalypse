/**
 * Operation: Dead Horizon — Lightweight JSON-driven radio transmissions
 * for Commander Reyes (Overwatch) and Dr. Elena Vance (Bio-Lab).
 */
export const STORY_TRANSMISSIONS = {
  city_1: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Vanguard-1, rail-carrier is live. Push down 4th Ave and clear the quarantine blockade.' },
    checkpoint: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Halfway through the sector. Watch the alleys—Kestrel-9 infected are swarming.' },
    finale: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Heavy armored hostiles ahead! Aim for the head or glowing weak points.' }
  },
  city_2: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Entering Midtown Underpass. Expect tight corners and zero visibility in the tunnel.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'My containment logs are still in the St. Jude core. Keep moving toward Metro Plaza.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Double-Tank siege blocking the exit! Use the fuel barrels if you have a clear shot.' }
  },
  city_3: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Metro Plaza is right ahead. Recon spotted a mutated Riot Brute leading the pack.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'The Riot Brute wears Kevlar—target its exposed bio-cores to stagger it.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Riot Brute inbound! Drop it and secure the M870 Breacher from the supply drop.' }
  },
  suburbs_1: {
    intro: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Hollow Oaks was evacuated six weeks ago, but fast Runners are nesting in the houses.' },
    checkpoint: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Checkpoint cleared. Stay sharp—they are flanking from backyard alleys.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Heavy horde converging at the cul-de-sac. Hold the line!' }
  },
  suburbs_2: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Main avenue is choked by a school bus pileup. Rail-carrier is routing through the parking lot.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Watch for Bile Spitters—you can shoot their acid globs right out of the air.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Clear the strip-mall blockade so we can reach the Oakwood gate.' }
  },
  suburbs_3: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Final suburban push. Break through the Oakwood Evacuation Gate.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'I am picking up military transponders just beyond the treeline at Blackwood.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Gate siege! Take down the Brute and grab the M4A1 Carbine.' }
  },
  military_1: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Blackwood Outpost fell three days ago. Follow the logging road to the perimeter.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'The military tried to contain Kestrel-9 here, but the infected overran the bunkers.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Forward roadblock ahead. Expect armored infected.' }
  },
  military_2: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Cutting through the Humvee motor pool and underground bunker tunnel.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Data confirms Subject Zero is still in St. Jude Sub-Level. Keep pushing!' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Tunnel exit is heavily guarded. Clear them out!' }
  },
  military_3: {
    intro: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Command Gate ahead. An Armored Juggernaut is guarding the inner compound.' },
    checkpoint: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Its armor plating is thick—focus fire on the glowing chest and shoulder cores.' },
    finale: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Juggernaut engaged! Bring it down to unlock the MP5K Vector.' }
  },
  hospital_1: {
    intro: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Welcome to St. Jude. This is where Kestrel-9 first mutated. Stay alert in Triage.' },
    checkpoint: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'Power is flickering across the ward. Watch every doorway.' },
    finale: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Bio-Hazard Tank blocking the elevator shaft! Clear the bay.' }
  },
  hospital_2: {
    intro: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Quarantine Sub-Level. Containment vats are ruptured—expect Spitters and Tanks.' },
    checkpoint: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'One more sector to the reactor core. Hang in there, Vanguard-1.' },
    finale: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'The core airlock is just ahead. Brace for heavy resistance.' }
  },
  hospital_3: {
    intro: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Containment Core. Subject Zero is awake—if it breaches, the city is lost.' },
    checkpoint: { speaker: 'CMDR. REYES', role: 'OVERWATCH', text: 'All weapons free! Target its glowing Bio-Titan cores.' },
    finale: { speaker: 'DR. VANCE', role: 'BIO-LAB', text: 'Subject Zero is right in front of you! End Operation Dead Horizon!' }
  }
};

export function getStoryTransmission(levelId, beat) {
  return STORY_TRANSMISSIONS[levelId]?.[beat] || null;
}
