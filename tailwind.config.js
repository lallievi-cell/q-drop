/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            animation: {
                'blob': 'blob 7s infinite',
                'bounce-slow': 'bounce-slow 1.5s ease-in-out infinite',
            },
            keyframes: {
                blob: {
                    '0%': { transform: 'translate(0px, 0px) scale(1)' },
                    '33%': { transform: 'translate(30px, -50px) scale(1.1)' },
                    '66%': { transform: 'translate(-20px, 20px) scale(0.9)' },
                    '100%': { transform: 'translate(0px, 0px) scale(1)' },
                },
                'bounce-slow': {
                    '0%, 100%': { transform: 'translateY(-15%)' },
                    '50%': { transform: 'translateY(15%)' },
                }
            }
        },
    },
    plugins: [],
}
