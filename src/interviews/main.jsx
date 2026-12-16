import React from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import InterviewsApp from './InterviewsApp.jsx';
import '../tokens.css';
import '../chrome.css';
import './interviews.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <InterviewsApp />
    <Analytics />
  </React.StrictMode>,
);
