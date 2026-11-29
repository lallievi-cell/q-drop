import { describe, expect, it } from 'vitest';
import itDict from '../../i18n/it.json';
import enDict from '../../i18n/en.json';

describe('i18n dictionary parity', () => {
    it('keeps identical translation keys between it.json and en.json', () => {
        const itKeys = Object.keys(itDict).sort();
        const enKeys = Object.keys(enDict).sort();

        const missingInIt = enKeys.filter((k) => !(k in itDict));
        const missingInEn = itKeys.filter((k) => !(k in enDict));

        expect(missingInIt).toEqual([]);
        expect(missingInEn).toEqual([]);
    });
});
