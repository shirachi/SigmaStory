import { describe, expect, it } from 'vitest';
import { ITEM_BY_ID } from '../../src/data/items';
import { addItemToInventory, buyShopItem, removeItemFromInventory, sellInventoryItem } from '../../src/sim/player';
import type { PlayerState, SimEvent } from '../../src/sim/types';
import { makeHero } from './helpers/hero';

const POTION = 'hp_pot_s';
const held = (hero: PlayerState, itemId: string) => hero.inventory.find((e) => e.itemId === itemId)?.qty ?? 0;

function heroWith(qty: number): PlayerState {
  const hero = makeHero('Warrior');
  hero.inventory = hero.inventory.filter((e) => e.itemId !== POTION);
  if (qty > 0) addItemToInventory(hero, POTION, qty);
  return hero;
}

describe('removeItemFromInventory', () => {
  it('takes part of a stack and leaves the rest', () => {
    const hero = heroWith(3);
    expect(removeItemFromInventory(hero, POTION, 2)).toBe(true);
    expect(held(hero, POTION)).toBe(1);
  });

  it('drops the entry when the stack runs out', () => {
    const hero = heroWith(2);
    expect(removeItemFromInventory(hero, POTION, 2)).toBe(true);
    expect(hero.inventory.some((e) => e.itemId === POTION)).toBe(false);
  });

  it('takes nothing when there are too few, or none', () => {
    const hero = heroWith(1);
    expect(removeItemFromInventory(hero, POTION, 2)).toBe(false);
    expect(held(hero, POTION)).toBe(1);
    expect(removeItemFromInventory(heroWith(0), POTION)).toBe(false);
  });
});

describe('buyShopItem', () => {
  const { price, sellValue } = ITEM_BY_ID[POTION];

  it('swaps exactly the price for one item', () => {
    const hero = heroWith(0);
    hero.gold = price;
    const events: SimEvent[] = [];
    expect(buyShopItem(hero, POTION, events)).toBe(true);
    expect(hero.gold).toBe(0);
    expect(held(hero, POTION)).toBe(1);
    expect(events.map((e) => e.type)).toEqual(['sfx', 'toast']);
  });

  it('refuses a hero one gold short', () => {
    const hero = heroWith(0);
    hero.gold = price - 1;
    const events: SimEvent[] = [];
    expect(buyShopItem(hero, POTION, events)).toBe(false);
    expect(hero.gold).toBe(price - 1);
    expect(held(hero, POTION)).toBe(0);
    expect(events).toMatchObject([{ type: 'toast', tone: 'warn' }]);
  });

  it('ignores an item that does not exist', () => {
    const hero = heroWith(0);
    expect(buyShopItem(hero, 'no_such_item', [])).toBe(false);
  });

  it('pays the sell value back, never more than the price', () => {
    const hero = heroWith(1);
    hero.gold = 0;
    expect(sellInventoryItem(hero, POTION, [])).toBe(true);
    expect(hero.gold).toBe(sellValue);
    expect(sellValue).toBeLessThanOrEqual(price);
    expect(held(hero, POTION)).toBe(0);
  });
});
