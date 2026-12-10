import type { Step } from './townQuests';

/**
 * Pizza Outpost town line (Lv.82–90): the survivors of the latest hot dog attack, camped on the
 * Hot Dog Kingdom's south-east rim (src/sim/pizzaOutpost.ts). `townQuests.ts` turns these steps into
 * `q_town_pizza_1..6` with its `line()` helper, so ids, titles, prereqs and pay match every other town.
 */
export const PIZZA_OUTPOST_STEPS: Step[] = [
  { giver: 'hamlet-host-pizza-outpost', name: 'What Is Left of Us', level: 82, talk: 'hotdog_dog',
    text: 'Captain Margherita counts her people every morning: forty, out of the hundred who came through the far ovens from the pizza world. The hot dogs struck the night they arrived. Sit by the campfire and hear how the outpost came to be.',
    items: [{ itemId: 'hp_pot_l', qty: 5 }] },
  // pizza gear reward: pizza_crust_ring
  { giver: 'pizza_archer_pepperonia', name: 'Barking at the Tree Line', level: 84, kill: 'hotdog_dog', count: 12, zones: ['hot-dog-kingdom'],
    text: 'From the lookout, Archer Pepperonia watches Hot Dog Dogs zig-zag through the Relish Meadows toward the torn tents every dusk. Defeat 12 Hot Dog Dogs before the next pack reaches the palisade.',
    items: [{ itemId: 'pizza_crust_ring', qty: 1 }] },
  { giver: 'pizza_medic', name: 'Splints from Stale Crusts', level: 85, deliver: 'hotdog_bun_crust', count: 8, from: 'hotdog_dog', zones: ['hot-dog-kingdom'],
    text: 'Medic Calzonia has run out of everything but patients. Toasted bun crust, she swears, sets a broken crust better than any splint. Bring her 8 Golden Bun Crusts from the Hot Dog Dogs.',
    items: [{ itemId: 'mp_pot_l', qty: 5 }] },
  // pizza gear reward: pizza_pepperoni_ring
  { giver: 'pizza_guard_quattro', name: 'Lances from the Grillfields', level: 87, kill: 'hotdog_knight', count: 12, zones: ['hot-dog-kingdom'],
    text: 'Guard Quattro still wears a bandage where an Elite Knight’s lance found his shoulder. The knights ride down from the northern Grillfields to test the palisade. Defeat 12 Hot Dog Elite Knights so the camp can sleep.',
    items: [{ itemId: 'pizza_pepperoni_ring', qty: 1 }] },
  { giver: 'pizza_archer_funghi', name: 'Douse the Lanterns', level: 89, kill: 'hotdog_dragon', count: 8, zones: ['hot-dog-kingdom'],
    text: 'Archer Funghi douses every lantern when the Hot Dog Dragons light up the Ketchup Crags. One more scorched night and the last tents will burn. Defeat 8 Hot Dog Dragons on the crags to the west.',
    items: [{ itemId: 'power_elixir', qty: 2 }] },
  // pizza gear reward: pizza_slice_charm
  { giver: 'hamlet-host-pizza-outpost', name: 'The Ovens Will Burn Again', level: 90, talk: 'hotdog_dragon',
    text: 'The meadows are quiet for the first time since the attack. Captain Margherita gathers the survivors around the campfire, shares the last real slice in camp with you, and makes a promise: one day the outpost walks home, and the ovens will burn again.',
    items: [{ itemId: 'pizza_slice_charm', qty: 1 }, { itemId: 'power_elixir', qty: 3 }, { itemId: 'hp_pot_l', qty: 5 }, { itemId: 'mp_pot_l', qty: 5 }] },
];
