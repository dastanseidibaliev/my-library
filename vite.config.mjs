import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { libraryPlugin } from './server/library.mjs';
export default defineConfig(({ mode }) => ({ base: mode === 'pages' ? '/my-library/' : '/', plugins:[react(),libraryPlugin()], server:{host:'localhost',port:5173,strictPort:true}, preview:{host:'localhost'} }));
