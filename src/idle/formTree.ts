// Evolution forms: the choice made at each Evolve. Generated from the old
// evolution tree (src/evolutionPreview.ts) by hand-picked identity per branch.
// Each element has three Drake branches; each branch two Young forms; each
// Young form a Mastery and a Forbidden Dragon form; each of those two Ancient
// forms. Rules live in idleForms.ts.

import type { IdleElement } from "./idleConfig";

export type FormStat = "damage" | "speed" | "gold" | "bossGold" | "offline" | "discount" | "claw" | "tail" | "breath" | "hp" | "critChance" | "element" | "doubleStrike";
export type ArtClass = "guardian" | "raider" | "mystic";

export type YoungForm = { name: string; mastery: "Sovereign" | "Warden"; forbidden: "Avatar" | "Ravager" };
export type FormBranch = { name: string; idea: string; stat: FormStat; artClass: ArtClass; color: string; young: [YoungForm, YoungForm] };

export const FORM_TREE: Record<IdleElement, [FormBranch, FormBranch, FormBranch]> = {
  fire: [
    {
      name: "Flame",
      idea: "pure damage / burn tempo",
      stat: "breath",
      artClass: "raider",
      color: "#ff6a3d",
      young: [
        {
          name: "Inferno",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Volcanic",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    },
    {
      name: "Smoke",
      idea: "evasion / ambush",
      stat: "claw",
      artClass: "mystic",
      color: "#c9b8b0",
      young: [
        {
          name: "Ashen",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Cinderfang",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    },
    {
      name: "Magma",
      idea: "armor / heavy hits",
      stat: "tail",
      artClass: "guardian",
      color: "#ff9a2e",
      young: [
        {
          name: "Lava",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Obsidian",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    }
  ],
  water: [
    {
      name: "Tide",
      idea: "flow sustain",
      stat: "breath",
      artClass: "mystic",
      color: "#4fc3f7",
      young: [
        {
          name: "River",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Wavecrash",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    },
    {
      name: "Frost",
      idea: "block / slow control",
      stat: "tail",
      artClass: "guardian",
      color: "#b3ecff",
      young: [
        {
          name: "Glacier",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Hailstorm",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    },
    {
      name: "Mist",
      idea: "dodge / misdirection",
      stat: "speed",
      artClass: "raider",
      color: "#9fb7d9",
      young: [
        {
          name: "Cloud",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Mirage",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    }
  ],
  earth: [
    {
      name: "Stone",
      idea: "defense / guard",
      stat: "hp",
      artClass: "guardian",
      color: "#c4a46b",
      young: [
        {
          name: "Ironhide",
          mastery: "Warden",
          forbidden: "Ravager"
        },
        {
          name: "Mountain",
          mastery: "Sovereign",
          forbidden: "Avatar"
        }
      ]
    },
    {
      name: "Thorn",
      idea: "counter / bleed",
      stat: "claw",
      artClass: "raider",
      color: "#8bc34a",
      young: [
        {
          name: "Briar",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Venomroot",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    },
    {
      name: "Crystal",
      idea: "crit / scaling",
      stat: "gold",
      artClass: "mystic",
      color: "#c39bff",
      young: [
        {
          name: "Gem",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Prism",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    }
  ],
  light: [
    {
      name: "Radiant",
      idea: "balanced radiant growth",
      stat: "breath",
      artClass: "mystic",
      color: "#ffe082",
      young: [
        {
          name: "Guardian",
          mastery: "Warden",
          forbidden: "Ravager"
        },
        {
          name: "Solar",
          mastery: "Sovereign",
          forbidden: "Avatar"
        }
      ]
    },
    {
      name: "Stormlight",
      idea: "speed / crit lightning",
      stat: "speed",
      artClass: "raider",
      color: "#fff59d",
      young: [
        {
          name: "Star",
          mastery: "Warden",
          forbidden: "Ravager"
        },
        {
          name: "Tempest",
          mastery: "Sovereign",
          forbidden: "Avatar"
        }
      ]
    },
    {
      name: "Sacred",
      idea: "barrier / blessing",
      stat: "hp",
      artClass: "guardian",
      color: "#fffde7",
      young: [
        {
          name: "Judgment",
          mastery: "Warden",
          forbidden: "Ravager"
        },
        {
          name: "Seraph",
          mastery: "Sovereign",
          forbidden: "Avatar"
        }
      ]
    }
  ],
  dark: [
    {
      name: "Shadow",
      idea: "dodge / execute",
      stat: "claw",
      artClass: "raider",
      color: "#8c7bff",
      young: [
        {
          name: "Night",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Voidstep",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    },
    {
      name: "Blood",
      idea: "lifesteal / ferocity",
      stat: "speed",
      artClass: "guardian",
      color: "#ff5252",
      young: [
        {
          name: "Bloodfang",
          mastery: "Warden",
          forbidden: "Ravager"
        },
        {
          name: "Vampiric",
          mastery: "Sovereign",
          forbidden: "Avatar"
        }
      ]
    },
    {
      name: "Curse",
      idea: "debuff / doom marks",
      stat: "breath",
      artClass: "mystic",
      color: "#ce93d8",
      young: [
        {
          name: "Hex",
          mastery: "Sovereign",
          forbidden: "Avatar"
        },
        {
          name: "Reaper",
          mastery: "Warden",
          forbidden: "Ravager"
        }
      ]
    }
  ]
} as Record<IdleElement, [FormBranch, FormBranch, FormBranch]>;
