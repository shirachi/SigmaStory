import { describe, expect, it } from 'vitest';
import { getRegionAmbience, REGION_AMBIENCE_CONFIGS } from '../../src/data/regionAmbience';
import { ZONE_PROGRESSION } from '../../src/sim/zoneProgression';

describe('10-region ambient particles & weather configs', () => {
  it('defines 10 distinct region configs with valid overlay budgets and colors', () => {
    expect(REGION_AMBIENCE_CONFIGS).toHaveLength(10);
    expect(new Set(REGION_AMBIENCE_CONFIGS.map((r) => r.id)).size).toBe(10);
    for (const cfg of REGION_AMBIENCE_CONFIGS) {
      expect(cfg.overlayStrands).toBeGreaterThan(0);
      expect(cfg.overlayStrands).toBeLessThanOrEqual(64);
      expect(cfg.moteColors).toHaveLength(3);
    }
  });

  it('maps every progression zone in the world explicitly to one of the 10 region configs', () => {
    const mappedZones = new Set(REGION_AMBIENCE_CONFIGS.flatMap((c) => c.zones));
    for (const zone of ZONE_PROGRESSION) {
      expect(mappedZones.has(zone.id), `zone "${zone.id}" should belong to a region ambience config`).toBe(true);
      expect(getRegionAmbience(zone.id).zones).toContain(zone.id);
    }
  });
});
