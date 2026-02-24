/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: "#1a73e8",
                secondary: "#ff6d00",
                dark: "#1e1e2f",
                light: "#f4f5f7"
            }
        },
    },
    plugins: [],
}
