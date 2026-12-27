import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const v = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: v("background"), foreground: v("foreground"), border: v("border"), input: v("input"), ring: v("primary"),
        card: { DEFAULT: v("card"), foreground: v("foreground") },
        popover: { DEFAULT: v("card"), foreground: v("foreground") },
        primary: { DEFAULT: v("primary"), foreground: v("primary-foreground") },
        muted: { DEFAULT: v("muted"), foreground: v("muted-foreground") },
        accent: { DEFAULT: v("muted"), foreground: v("foreground") },
        secondary: { DEFAULT: v("muted"), foreground: v("foreground") },
        destructive: { DEFAULT: v("destructive"), foreground: v("card") },
        marigold: v("marigold"),
      },
      borderRadius: { lg: "0.75rem", md: "0.6rem", sm: "0.4rem" },
      fontFamily: {
        sans: ["Hanken Grotesk Variable", "system-ui", "sans-serif"],
        display: ["Bricolage Grotesque Variable", "Hanken Grotesk Variable", "sans-serif"],
      },
    },
  },
  plugins: [animate],
} satisfies Config;
