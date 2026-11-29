import React, { useCallback, useMemo } from 'react';
import Particles, { initParticlesEngine } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';

// Initialize once
let engineReady = false;
const initPromise = initParticlesEngine(async (engine) => {
    await loadSlim(engine);
    engineReady = true;
});

/**
 * Ambient cosmic particles — floats behind game content
 */
export const AmbientParticles = React.memo(() => {
    const [ready, setReady] = React.useState(engineReady);

    React.useEffect(() => {
        if (!engineReady) {
            initPromise.then(() => setReady(true));
        }
    }, []);

    const options = useMemo(() => ({
        fullScreen: { enable: false },
        fpsLimit: 60,
        particles: {
            number: { value: 30, density: { enable: true, width: 400, height: 800 } },
            color: { value: ["#22d3ee", "#818cf8", "#a78bfa", "#c084fc", "#f0abfc"] },
            shape: { type: "circle" },
            opacity: {
                value: { min: 0.1, max: 0.4 },
                animation: { enable: true, speed: 0.5, sync: false }
            },
            size: {
                value: { min: 0.5, max: 2 },
                animation: { enable: true, speed: 1, sync: false }
            },
            move: {
                enable: true,
                speed: { min: 0.2, max: 0.6 },
                direction: "top",
                outModes: { default: "out" }
            }
        },
        detectRetina: true
    }), []);

    if (!ready) return null;

    return (
        <div className="fixed inset-0 pointer-events-none z-[1]">
            <Particles
                id="ambient-particles"
                options={options}
                style={{ position: 'absolute', inset: 0 }}
            />
        </div>
    );
});

AmbientParticles.displayName = 'AmbientParticles';

export default AmbientParticles;
