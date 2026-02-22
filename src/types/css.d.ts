// Allow importing CSS files in TypeScript without type errors
declare module '*.css' {
  const content: { [className: string]: string };
  export default content;
}

// Allow side-effect CSS imports like "import './globals.css'"
declare module '*.css';
