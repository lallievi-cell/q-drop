import { getPhotonicRules, getRotationInterval } from '../../engine/anomalies';
import { useTranslation } from '../../hooks/useTranslation';

export default function AnomalyEffect({ anomaly, phase, relics = [] }) {
    const { t } = useTranslation();
    if (anomaly.id === 'photonic' && phase) {
        return t('anomaly.photonic.phase_desc', getPhotonicRules(phase));
    }
    if (anomaly.id === 'kinetic' && getRotationInterval(relics, anomaly) === 5) {
        return t('anomaly.kinetic.immune');
    }
    return t(`anomaly.${anomaly.id}.desc`, anomaly.desc);
}
