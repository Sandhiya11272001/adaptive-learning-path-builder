/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        node: {
          start: "#16a34a",
          unit: "#2563eb",
          assessment: "#2563eb",
          group: "#9333ea",
          end: "#374151",
        },
      },
    },
  },
  plugins: [],
};
