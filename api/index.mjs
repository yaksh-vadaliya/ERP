// The whole API as one Vercel function. vercel.json sends every /api request here.
import { createApp } from '../apps/api/dist/app.js';

export default createApp();
