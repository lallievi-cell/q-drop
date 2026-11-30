import { COLORS, BLOCK_GLOW } from '../../utils/constants';
import { BlockTierGlyph } from './HazardVisual';

const BlockVisual = ({ value, frozen, merging }) => {
    const glowColor = BLOCK_GLOW[value] || 'rgba(255,255,255,0.2)';
    const tierClass = value >= 10 ? 'block-tier-max' : value >= 7 ? 'block-tier-high' : value >= 4 ? 'block-tier-mid' : '';

    return (
        <>
            {frozen && (
                <div className="qdrop-piece-ice absolute inset-0 z-30 rounded-xl md:rounded-2xl border-2 border-sky-300/60 shadow-[inset_0_0_15px_rgba(125,211,252,0.8),0_0_15px_rgba(125,211,252,0.5)] bg-sky-100/30 backdrop-blur-[2px] backdrop-brightness-125 overflow-hidden flex items-center justify-center pointer-events-none">
                    <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent mix-blend-overlay"></div>
                    <div className="w-[150%] h-[150%] bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.2)_25%,rgba(255,255,255,0.2)_50%,transparent_50%,transparent_75%,rgba(255,255,255,0.2)_75%,rgba(255,255,255,0.2)_100%)] bg-[length:20px_20px] mix-blend-overlay opacity-50"></div>
                </div>
            )}

            <div
                data-value={value}
                className={`qdrop-piece-face w-full h-full rounded-xl md:rounded-2xl flex items-center justify-center text-2xl md:text-3xl font-black transition-shadow duration-300 relative ${value > 0 ? COLORS[value] : ''} ${value > 0 ? 'glossy-block' : ''} ${tierClass} overflow-hidden`}
                style={value > 0 ? {
                    boxShadow: merging
                        ? `0 0 30px ${glowColor}, 0 0 60px ${glowColor}, inset 0 2px 3px rgba(255,255,255,0.3)`
                        : `0 4px 12px rgba(0,0,0,0.4), 0 0 8px ${glowColor.replace('0.6', '0.15')}, inset 0 2px 3px rgba(255,255,255,0.25), inset 0 -2px 6px rgba(0,0,0,0.4)`
                } : {}}
            >

                {value === -1 && (
                    <div className="absolute inset-0 bg-stone-700 before:absolute before:inset-0 before:bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] before:from-stone-500/40 before:to-transparent border-t-2 border-l-2 border-stone-500 shadow-[inset_-4px_-4px_10px_rgba(0,0,0,0.6)]">
                        <div className="w-full h-full opacity-20 bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,#000_5px,#000_6px)]"></div>
                    </div>
                )}
                {value === -2 && (
                    <div className="absolute inset-0 bg-slate-600 before:absolute before:inset-0 before:bg-gradient-to-br before:from-slate-400 before:to-slate-800 border-2 border-slate-400 shadow-[inset_0_0_15px_rgba(0,0,0,0.8)]">
                        <div className="absolute inset-[15%] border border-slate-400/30 flex items-center justify-center bg-slate-800/50 shadow-inner">
                            <div className="w-2 h-2 rounded-full bg-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.8)]"></div>
                        </div>
                        <div className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                        <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                        <div className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                        <div className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-900"></div>
                    </div>
                )}
                {value === -3 && (
                    <div className="absolute inset-0 bg-indigo-950 before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] before:from-purple-900/50 before:to-black border border-indigo-500/30 shadow-[inset_0_0_20px_rgba(0,0,0,1)] flex items-center justify-center">
                        <div className="w-3/4 h-3/4 bg-black rotate-45 border border-fuchsia-500/20 shadow-[0_0_15px_rgba(192,38,211,0.3)]"></div>
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
                    </div>
                )}
                {value === 0 && (
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 border border-white/40 shadow-[inset_0_0_20px_rgba(255,255,255,0.5),0_0_15px_rgba(236,72,153,0.6)] flex items-center justify-center overflow-hidden">
                        <div className="absolute w-full h-full bg-[conic-gradient(from_0deg,transparent_0_340deg,white_360deg)] animate-[spin_2s_linear_infinite] opacity-50"></div>
                        <div className="w-[85%] h-[85%] rounded-md bg-gradient-to-br from-indigo-900 via-purple-900 to-black flex items-center justify-center shadow-inner z-10">
                            <div className="w-2 h-2 rounded-full bg-white animate-ping"></div>
                        </div>
                    </div>
                )}

                {value > 0 && (
                    <span
                        className="drop-shadow-lg relative z-10 flex flex-col items-center leading-none qdrop-upright"
                        style={{
                            textShadow: '0 2px 4px rgba(0,0,0,0.3)'
                        }}
                    >
                        {value >= 6 && (
                            <span className="mb-[-1px] opacity-90">
                                <BlockTierGlyph val={value} />
                            </span>
                        )}
                        <span>{value}</span>
                    </span>
                )}
            </div>
        </>
    );
};

export default BlockVisual;
