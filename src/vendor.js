// Module entry: loads the styles and third-party libraries the classic app script expects as
// globals. Everything is bundled, so the app makes no CDN requests at runtime.
import './styles/app.css';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import Chart from 'chart.js/auto';
import heroLogo from './assets/hero-logo.png';
import opportunities from '../seed/opportunities.json';
import proposals from '../seed/proposals.json';
import team from '../seed/team.json';
import { merge3 } from './lib/merge.js';
import * as tracker from './lib/tracker.js';

Object.assign(window, { XLSX, JSZip, PptxGenJS, Chart });
window.BDOS_ASSETS = { heroLogo };
window.BDOS_SEED = { opportunities, proposals, team };
window.bdosMerge3 = merge3;
window.bdosTracker = tracker;

// PDF reading (reference reports) is loaded only when someone attaches a PDF.
window.bdosLoadPdfJs = async () => {
  const lib = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  return lib;
};

// Start the app (classic script) now that its globals exist.
const app = document.createElement('script');
app.src = __BDOS_APP_URL__;
app.async = false;
app.onerror = () => {
  document.getElementById('view-root').textContent = 'BDOS could not load. Refresh the page; if it keeps happening, contact your administrator.';
};
document.head.appendChild(app);
