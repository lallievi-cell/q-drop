import { describe, expect, it } from 'vitest';
import { DISCOVERIES, claimDiscovery, getDiscoveryStatus, normalizeClaimedDiscoveries } from '../discoveries';
import { DEFAULT_META, parseProfileBackup } from '../../utils/storage';
describe('discovery archive', () => {
    const wallet = { ...DEFAULT_META, quantumFragments: 10 };
    it('never grants an incomplete or unknown discovery', () => {
        expect(claimDiscovery(wallet, { bestPhase: 0 }, 'first_contact')).toBe(wallet);
        expect(claimDiscovery(wallet, { bestPhase: 9 }, 'unknown')).toBe(wallet);
    });
    it('grants each reward once and preserves the research wallet', () => {
        const first = claimDiscovery(wallet, { bestPhase: 3 }, 'first_contact');
        expect(first.quantumFragments).toBe(15);
        expect(first.unlockedRelics).toEqual(wallet.unlockedRelics);
        expect(first.claimedDiscoveries).toEqual(['first_contact']);
        expect(claimDiscovery(first, { bestPhase: 3 }, 'first_contact')).toBe(first);
        expect(claimDiscovery(first, { bestPhase: 3 }, 'first_anomaly').quantumFragments).toBe(25);
    });
    it('counts unique relics and clamps progress', () => {
        const item = DISCOVERIES.find(d => d.id === 'catalog');
        expect(getDiscoveryStatus(item, {}, { ...wallet, discoveredRelics: ['a', 'a', 'b'] }).progress).toBe(2);
        expect(getDiscoveryStatus(item, {}, { ...wallet, discoveredRelics: Array.from({ length: 10 }, (_, i) => String(i)) }).progress).toBe(8);
    });
    it('normalizes legacy and duplicate claims in profile backups', () => {
        expect(normalizeClaimedDiscoveries(['first_contact', 'first_contact', 'fake'])).toEqual(['first_contact']);
        expect(parseProfileBackup(JSON.stringify({ meta: {}, stats: {} })).meta.claimedDiscoveries).toEqual([]);
        expect(parseProfileBackup(JSON.stringify({ meta: { claimedDiscoveries: ['first_contact'] }, stats: {} })).meta.claimedDiscoveries).toEqual(['first_contact']);
    });
});
