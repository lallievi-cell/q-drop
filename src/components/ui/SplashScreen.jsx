import React from 'react';
import { motion } from 'framer-motion';
import logo from '../../assets/logo-qdrop.webp';

const SplashScreen = ({ onFinish }) => {
    React.useEffect(() => {
        const timer = setTimeout(onFinish, 2200);
        return () => clearTimeout(timer);
    }, [onFinish]);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.5 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950"
        >
            {/* Central glow */}
            <div
                className="absolute w-96 h-96 rounded-full"
                style={{
                    background: 'radial-gradient(circle, rgba(6,182,212,0.15) 0%, transparent 70%)',
                    animation: 'breathe 2s ease-in-out infinite'
                }}
            />

            <div className="flex flex-col items-center z-10">
                {/* Logo entrance */}
                <motion.img
                    src={logo}
                    alt="Q-DROP"
                    className="w-80 h-auto"
                    initial={{ scale: 0.6, opacity: 0, filter: 'blur(20px)' }}
                    animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                    transition={{
                        duration: 1.2,
                        ease: [0.16, 1, 0.3, 1],
                        delay: 0.2
                    }}
                    style={{
                        filter: 'drop-shadow(0 0 60px rgba(34,211,238,0.3))'
                    }}
                />

                {/* Loading bar */}
                <motion.div
                    className="w-32 h-0.5 mt-8 rounded-full overflow-hidden bg-slate-800"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                >
                    <motion.div
                        className="h-full rounded-full"
                        style={{
                            background: 'linear-gradient(90deg, #06b6d4, #3b82f6)',
                            boxShadow: '0 0 10px rgba(6,182,212,0.6)'
                        }}
                        initial={{ width: '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: 1.5, delay: 0.5, ease: 'easeInOut' }}
                    />
                </motion.div>
            </div>
        </motion.div>
    );
};

export default SplashScreen;
