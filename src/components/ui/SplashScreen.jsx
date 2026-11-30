import { useEffect } from 'react';
import { motion } from 'framer-motion';
import GameBrand from './GameBrand';

const SplashScreen = ({ onFinish }) => {
    useEffect(() => {
        const timer = setTimeout(onFinish, 620);
        return () => clearTimeout(timer);
    }, [onFinish]);

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: .16 }} className="qdrop-splash">
            <GameBrand className="qdrop-splash-brand" />
        </motion.div>
    );
};

export default SplashScreen;
