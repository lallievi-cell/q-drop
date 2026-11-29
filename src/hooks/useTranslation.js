import { useCallback } from 'react';
import { useGame } from '../context/GameContext';
import it from '../i18n/it.json';
import en from '../i18n/en.json';

const translations = { it, en };

export const useTranslation = () => {
    const { gameSettings } = useGame();
    // Default to Italian if settings or language are undefined for any reason
    const lang = gameSettings?.language || 'it'; 

    const t = useCallback((key, fallback) => {
        // Fallback to Italian dictionary, then to the provided fallback text, then to the key itself
        let text = translations[lang]?.[key] || translations['it']?.[key] || fallback || key;
        
        // Very basic interpolation if fallback is an object (for keys like t('key', { val: 1 }))
        if (typeof fallback === 'object' && fallback !== null) {
            text = translations[lang]?.[key] || translations['it']?.[key] || key;
            for (const [k, v] of Object.entries(fallback)) {
                text = text.replace(`{${k}}`, v);
            }
        }

        return text;
    }, [lang]);

    return { t, lang };
};
