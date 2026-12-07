import {Activity, AudioLines, CircleHelp, Music2, Repeat2} from 'lucide-react';

export default function ReactorSettings({
    lang, sound, music, motionMode, hints, hintBusy, onSound, onMusic, onMotion, onHints
}) {
    const it = lang === 'it';
    const on = it ? 'Sì' : 'On';
    const off = it ? 'No' : 'Off';
    const motion = {
        standard: it ? 'Normali' : 'Standard',
        turbo: 'Turbo',
        off: it ? 'Disattivate' : 'Off'
    }[motionMode];

    function setting(icon, label, active, onClick, data, disabled = false) {
        return <button type="button" className="rx-setting-row" aria-label={label}
            aria-pressed={active} disabled={disabled} onClick={onClick} {...data}>
            {icon}<span>{label}</span>
            <span className="rx-setting-value" aria-hidden="true">{active ? on : off}<i className="rx-setting-switch"/></span>
        </button>;
    }

    return <div className="rx-settings-list" role="group" aria-label={it ? 'Preferenze di gioco' : 'Game preferences'}>
        {setting(<AudioLines/>, it ? 'Effetti sonori' : 'Sound effects', sound, onSound, {'data-rx-sound': true})}
        {setting(<Music2/>, it ? 'Musica' : 'Music', music, onMusic, {'data-rx-music': true})}
        <button type="button" className="rx-setting-row" data-rx-motion-mode onClick={onMotion}>
            <Activity/><span>{it ? 'Animazioni' : 'Animations'}</span>
            <span className="rx-setting-value">{motion}<Repeat2 size={17}/></span>
        </button>
        {setting(<CircleHelp/>, it ? 'Suggerimenti' : 'Hints', hints, onHints, {'data-rx-hints-toggle': true}, hintBusy)}
    </div>;
}
