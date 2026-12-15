/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: { colors: {
    'brand-teal': '#087F7A', 'brand-tosca': '#E6F5F1',
    'brand-yellow': '#F7D83D', 'brand-bg': '#F6F8F9',
    'brand-dark': '#18302D', 'brand-deep': '#075C57'
  }, borderRadius: { '2xl': '1.25rem' }, boxShadow: { soft: '0 12px 32px rgba(20,37,34,.06)' } } },
  plugins: []
};
