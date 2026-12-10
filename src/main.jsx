import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  ExternalLink,
  HeartPulse,
  LogOut,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  UserX,
  Wifi,
  WifiOff,
  Download,
  Upload,
  Loader2,
  Pencil,
  Save,
  X
} from 'lucide-react';
import './styles.css';
import { AayushHeader, AayushFooter } from './components/ClinicHeaderFooter.jsx';
import { searchMedicines, saveMedicinesList } from './lib/medicineApi.js';
import {
  completeAndRemovePatient,
  enqueuePatient,
  fetchQueue,
  getLocalQueue,
  removePatient,
  subscribeToQueue,
  updatePatientDetails,
  updatePatientStatus
} from './lib/supabase.js';

// Register Service Worker for PWA
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service Worker registration failed:', err);
    });
  });
}

const types = [
  'Tablet', 'Capsule', 'Syrup', 'Suspension', 'Injection', 'Cream', 'Gel', 'Ointment', 'Drops',
  'Eye Drop', 'Ear Drop', 'Nasal Drop', 'Mouth Drop', 'Inhaler', 'Powder'
];

// Dosage unit shown automatically (screen + print) for each medicine type
const DOSAGE_UNITS = {
  Tablet: 'Tab',
  Capsule: 'Cap',
  Syrup: 'ml',
  Suspension: 'ml',
  Injection: 'Inj',
  Drops: 'Drops',
  'Eye Drop': 'Drops',
  'Ear Drop': 'Drops',
  'Nasal Drop': 'Drops',
  'Mouth Drop': 'Drops',
  Inhaler: 'Puffs',
  Powder: 'Sachet'
};

const ML_STEPS = ['1', '1.5', '2', '2.5', '3', '3.5', '4', '5', '6', '7', '8', '9', '10'];
const frequencies = [
  '1-X-1', '1-1-1', '1-X-X', 'X-1-X', 'X-X-1', '1-1-X', 'X-1-1', '1-1-1-1',
  ...ML_STEPS.map((n) => `${n}ml-${n}ml-${n}ml`),
  'SOS', 'Once Daily', 'Twice Daily', 'Thrice Daily'
];
const durationOptions = ['1', '2', '3', '4', '5', '6', '7', '10', '14', '15', '21', '30'].map((d) => ({
  value: d,
  label: `${d} ${d === '1' ? 'Day' : 'Days'}`
}));
const qtyOptions = Array.from({ length: 10 }, (_, i) => String(i + 1));
const timings = ['After Food', 'Before Food', 'With Food', 'Empty Stomach', 'Morning', 'Afternoon', 'Evening', 'Night', 'At Bedtime', 'Any Time'];

const emptyMedicine = () => ({
  name: '',
  type: 'Tablet',
  dosage: '',
  frequency: '1-X-1',
  duration: '5',
  durationUnit: 'Days',
  qty: '',
  timing: 'After Food',
  custom: {}
});

// Show zeros in a frequency pattern as "X" (e.g. 1-0-1 -> 1-X-1)
const zeroToX = (val) =>
  String(val || '')
    .split('-')
    .map((part) => (part.trim() === '0' ? 'X' : part))
    .join('-');

const isNumericDose = (val) => /^\s*(\d+(\.\d+)?|\d*\s*[½¼¾])\s*$/.test(String(val || ''));

const formatDosage = (dosage, type) => {
  const val = String(dosage || '').trim();
  if (!val) return '';
  const unit = DOSAGE_UNITS[type];
  return unit && isNumericDose(val) ? `${val} ${unit}` : val;
};

const formatDaysForPrint = (val) => {
  if (!val) return '';
  const trimmed = String(val).trim();
  if (!trimmed) return '';
  if (/days?$/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.toUpperCase() === 'SOS') {
    return 'SOS';
  }
  return `${trimmed} ${trimmed === '1' ? 'Day' : 'Days'}`;
};

const blankProfile = {
  doctorName: '',
  qualification: '',
  specialization: '',
  registration: '',
  hours: ''
};

const blankClinic = {
  clinic: 'आयुष क्लिनिक',
  address: 'हरपळे बिल्डिंग, माळवाडी रोड शेजारी, आहाळवाडी, पुणे',
  phone: '9921667121',
  email: '',
  website: '',
  pharmacy: 'संजिवन मेडिकल अँड जनरल स्टोअर्स',
  pharmacyAddress: 'शॉप नं. 1, हरपळे बिल्डिंग, रूम नं. 186, माळवाडी रोड जवळ, आहाळवाडी, पुणे',
  pharmacyPhone: '',
  // Letterhead & branding
  altPhone: '',
  logo: '/aayush-clinic-logo-2026.png',
  singleDoctorLogoSide: 'left',
  watermark: '/family-watermark-logo.png',
  watermarkOpacity: 0.09,
  phoneLabel: 'मो.',
  hoursLabel: 'वेळ:',
  registrationLabel: 'रजि. नं. -'
};

// The letterhead has room for at most two doctors
const MAX_DOCTORS = 2;

// Fill in any settings missing from older saved data and enforce the doctor limit
const normalizeClinic = (clinic) => ({ ...blankClinic, ...(clinic || {}) });
const normalizeDoctors = (list) => (Array.isArray(list) ? list.slice(0, MAX_DOCTORS) : []);

// Shrink an uploaded image so settings stay small enough to sync (max side in px)
const imageFileToDataUrl = (file, maxSide = 900) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Not a valid image'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const webp = canvas.toDataURL('image/webp', 0.9);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const defaultDoctors = [
  {
    id: 'dr-nilesh-kadam',
    doctorName: 'डॉ. निलेश शंकर कदम',
    qualification: 'B.A.M.S. C.C.H.',
    specialization: '',
    registration: 'I-46829-A',
    hours: 'स. 9:30 ते दु. 1:30 आणि सायं. 5:30 ते रा. 9:30'
  },
  {
    id: 'dr-smita-kadam',
    doctorName: 'डॉ. स्मिता निलेश कदम',
    qualification: 'B.A.M.S.',
    specialization: '',
    registration: 'I-55585-A',
    hours: 'दु. 2 ते सायं. 5'
  }
];

const newDoctor = () => ({ id: crypto.randomUUID(), ...blankProfile });
const getTodayStr = () => new Date().toISOString().slice(0, 10);

function CaduceusLogo({ size = 52, className = '' }) {
  const height = Math.round((size * 356) / 299);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={height}
      viewBox="0 0 299 356"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M143.68 350.424c-.97-1.124-1.459-4.528-1.583-11.02l-.178-9.393-4.034-1.739c-8.964-3.866-12.689-9.813-12.894-20.582-.108-5.657.291-7.443 2.373-10.636 2.677-4.105 2.679-4.094-2.084-9.124-6.595-6.965-8.469-24.169-3.26-29.93 1.091-1.206 1.975-2.648 1.965-3.204-.011-.556-2.142-3.637-4.736-6.847-8.054-9.967-9.06-12.48-9.304-23.252-.197-8.675.025-9.935 2.569-14.551 1.531-2.78 4.071-6.473 5.643-8.207l2.858-3.152-3.746-4.315c-2.061-2.373-4.952-6.775-6.425-9.782-2.37-4.841-2.709-6.784-2.957-16.964-.243-9.97.015-12.184 1.944-16.672 1.224-2.847 3.518-6.463 5.098-8.036 2.785-2.772 3.751-5.503 1.934-5.468-.489.009-3.414-2.375-6.501-5.299-8.562-8.112-13.178-22.332-9.905-30.512l1.458-3.645-3.764-2.939c-3.693-2.883-5.757-5.984-8.832-13.275l-1.542-3.654-5.037 1.717c-4.827 1.645-5.261 1.633-10.337-.289-3.32-1.258-7.403-1.944-10.935-1.838-3.963.119-7.083-.497-10.507-2.074-2.678-1.235-6.871-2.324-9.316-2.422-2.979-.118-6.314-1.276-10.103-3.505-4.038-2.376-6.873-3.319-9.907-3.295-4.802.039-12.681-3.61-16.857-7.806l-2.653-2.665 5.536-1.35c6.745-1.645 24.595-11.006 36.638-19.215 4.887-3.331 15.106-10.322 22.708-15.536C83.968 8.316 85.249 7.627 93.041 5.94c18.041-3.907 32.475 4.14 35.088 19.563 1.008 5.944-.566 11.199-4.839 16.16-1.808 2.099-3.28 4.225-3.27 4.724.009.5 1.477 2.09 3.262 3.535 2.623 2.124 3.912 2.506 6.72 1.995 5.265-.957 6.058-2.385 5.986-10.777-.048-5.656-.586-8.483-2.215-11.633-4.459-8.626-2.175-17.946 5.416-22.101 10.278-5.626 21.579-.425 23.033 10.601.407 3.085-.101 5.641-1.982 9.968-2.223 5.114-2.475 6.878-2.076 14.542l.455 8.723 4.703.213c4.324.196 10.766-2.017 10.734-3.689-.007-.346-1.095-2.001-2.419-3.679-5.905-7.481-6.634-19.79-1.631-27.554 6.208-9.635 14.774-12.904 27.54-10.511 11.72 2.197 16.667 5.026 45.394 25.961 6.877 5.011 18.416 12.357 25.643 16.323 12.505 6.862 13.393 7.187 18.381 6.721 4.82-.451 5.245-.317 5.283 1.662.056 2.934-6.167 10.265-10.827 12.755-2.098 1.121-5.578 2.072-7.733 2.113-2.155.041-6.455 1.295-9.555 2.786-4.588 2.207-6.475 2.602-10.149 2.122-3.202-.418-5.145-.158-6.69.897-2.473 1.689-8.558 3.01-16.596 3.602-16.544 1.219-22.092 1.791-22.985 2.366-.546.352-1.594 2.16-2.329 4.019-1.483 3.749-5.463 8.369-9.608 11.153-2.495 1.675-2.706 2.342-2.595 8.179.17 8.934-2.96 15.866-11.137 24.665l-6.516 7.011 4.217 4.847c6.277 7.214 8.314 12.196 8.503 20.802.296 13.435-2.865 21.068-12.139 29.305l-4.665 4.144 3.133 3.226c7.411 7.63 8.071 9.248 8.214 20.132.161 12.299-1.395 16.007-9.965 23.752-5.489 4.961-7.362 8.083-4.819 8.035.58-.011 2.253 2.545 3.717 5.68 4.617 9.886 2.796 20.291-5.201 29.733-2.097 2.476-3.808 4.75-3.802 5.054.005.303 1.166 2.188 2.58 4.188 2.08 2.942 2.593 4.857 2.691 10.044.215 11.274-6.64 20.441-15.411 20.608l-2.898.055-.468 11.221c-.429 10.3-1.094 12.739-3.504 12.844-.344.015-1.258-.705-2.03-1.601zm2.634-25.96c-.278-14.6-.784-22.43-1.448-22.417-.669.013-.824 7.942-.449 23.001.326 13.06.951 22.738 1.448 22.418.482-.311.684-10.661.449-23.002zm-4.679-11.781c-.288-8.834-1.64-10.586-4.185-5.426-1.823 3.696-1.129 10.404 1.592 15.391l1.628 2.983.612-2.512c.337-1.382.496-6.078.353-10.436zm11.597 9.274c1.371-2.683 1.07-12.417-.428-13.86-2.279-2.193-2.675-1.165-2.837 7.358-.118 6.185.169 8.5 1.053 8.481.668-.014 1.663-.904 2.212-1.979zm8.051-4.893c6.225-10.514 3.622-18.444-9.241-28.156-1.066-.805-3.799-2.867-6.073-4.583-2.274-1.715-5.426-4.909-7.004-7.097-2.533-3.511-2.834-4.671-2.557-9.874l.314-5.897-4.208-2.552c-2.315-1.403-4.937-2.537-5.828-2.521-4.26.082-6.174 12.997-2.995 20.216 3.049 6.924 12.382 14.728 22.063 18.449 5.06 1.945 10.932 8.066 11.813 12.313.729 3.516.375 8.583-.942 13.465-.607 2.253-.508 2.369.958 1.119.899-.766 2.564-2.963 3.7-4.882zm-28.801-.687c-.923-6.699-.014-11.098 2.989-14.463 2.948-3.303 2.502-5.4-1.338-6.286-2.236-.516-3.15-.098-5.067 2.317-2.072 2.611-2.275 3.705-1.785 9.592.379 4.549 1.276 7.767 2.843 10.198 1.26 1.954 2.457 3.549 2.661 3.545.205-.004.068-2.21-.303-4.903zm29.218-32.404c5.104-4.781 7.606-10.429 7.483-16.895-.183-9.584-6.246-17.626-18.96-25.144-7.338-4.339-14.436-10.358-16.321-13.84-2.324-4.292-2.013-10.976.705-15.149 2.71-4.163 2.787-4.047-6.361-9.532-6.16-3.692-6.583-3.525-10.593 4.189-3.845 7.396-4.189 14.989-1.089 24.037 2.031 5.927 3.45 8.094 8.67 13.245 3.786 3.735 8.745 7.363 12.604 9.22 12.441 5.985 18.549 13.791 15.094 19.29-.872 1.387-1.502 4.555-1.45 7.288.156 8.216 3.731 9.368 10.218 3.291zm-14.164-6.231c.058-8.248-.973-11.734-3.456-11.687-1.351.026-.804 13.436.604 14.792 2.119 2.04 2.821 1.275 2.852-3.105zm-6.562-9.377c-.43-1.659-.487-1.658-1.18.022-.401.971-.371 2.545.066 3.5.757 1.652.814 1.651 1.18-.023.212-.966.182-2.541-.066-3.499zm25.641-24.493c6.941-4.404 11.092-12.4 11.542-22.233.303-6.607.041-7.833-2.875-13.483-1.764-3.418-4.257-7.127-5.54-8.241-3.355-2.915-17.915-12.418-22.071-14.405-1.943-.929-6.385-3.498-9.871-5.71-5.446-3.455-6.632-4.759-8.428-9.27-3.414-8.575-2.85-14.547 1.883-19.951 2.705-3.087 1.725-4.645-4.932-7.844l-5.734-2.756-3.432 4.066c-5.33 6.316-7.062 11.553-6.885 20.825.131 6.878.604 8.925 3.32 14.347 3.703 7.395 10.596 14.284 18.968 18.959 12.678 7.078 22.946 14.136 24.794 17.041 1.064 1.672 1.969 4.746 2.01 6.83.08 3.986-2.564 10.492-5.181 12.75-2.607 2.249-1.682 4.821 2.827 7.856 5.142 3.461 5.917 3.559 9.605 1.219zm-18.107-14.908c.049-13.522-.014-13.816-3.305-15.439l-3.029-1.494.2 10.484c.181 9.507.408 10.672 2.432 12.488 1.229 1.101 2.558 1.656 2.956 1.232.397-.423.733-3.695.746-7.271zm6.308-3.3c.094-5.467-1.94-4.793-2.177.721-.165 3.865.052 4.731.953 3.803.642-.661 1.192-2.697 1.224-4.524zm-15.273-5.713c-1.478-1.422-2.534 2.7-1.547 6.035.774 2.615.805 2.593 1.687-1.186.598-2.564.551-4.183-.14-4.849zm31.129-32.892c8.23-6.286 12.042-14.491 11.965-25.756-.031-4.567-.647-7.661-2.073-10.403-1.952-3.754-10.651-13.359-12.075-13.332-.38.007-3.612-1.699-7.182-3.792-3.64-2.134-11.727-5.359-18.41-7.342-13.464-3.995-22.423-8.69-26.973-14.136-2.474-2.962-3.207-4.909-3.644-9.683-.576-6.297.174-7.298 3.12-4.165 4.102 4.363 14.122 2.903 18.338-2.671 2.218-2.933 1.97-5.029-.719-6.083-7.356-2.883-16.038-1.747-22.604 2.957-8.315 5.957-10.532 15.757-5.634 24.906 4.618 8.627 11.048 13.233 32.851 23.534 18.354 8.672 21.66 10.719 24.55 15.202 3.97 6.159 1.733 15.864-5.16 22.381-3.839 3.629-4.176 5.193-1.589 7.369 2.382 2.004 7.511 4.548 9.204 4.566.752.007 3.467-1.591 6.035-3.552zm-51.043-94.178c-1.262-1.215.323-2.398 3.288-2.455 1.617-.031 2.949.394 2.959.944.011.55-.619 1.012-1.398 1.027-.78.015-2.037.278-2.792.584-.756.307-1.681.262-2.057-.1zm30.196 75.877c.473-13.054.454-13.199-1.907-14.95-3.092-2.293-5.925-3.152-6.817-2.066-.39.475-.336 6.836.12 14.137.802 12.861.907 13.314 3.354 14.59 4.627 2.414 4.747 2.146 5.25-11.711zm8.081 4.715c2.541-4.042 2.657-7.942.343-11.505-1.165-1.793-2.555-2.978-3.09-2.633-1.271.82-.98 16.512.306 16.488.537-.011 1.636-1.068 2.441-2.35zm-19.614-7.826c-.146-7.675-.462-9.493-1.646-9.47-1.707.032-2.979 2.266-3.857 6.775-.439 2.252.002 4.563 1.473 7.724 3.23 6.942 4.233 5.689 4.03-5.029zm33.688-33.279c9.409-5.106 17.316-16.898 17.913-26.713.34-5.586.137-6.285-2.885-9.947-5.014-6.077-10.308-8.656-17.585-8.565-6.631.082-11.861 2.123-12.325 4.81-.159.918 1.048 3.108 2.682 4.868 2.589 2.789 3.735 3.241 8.924 3.517 5.292.282 6.292.021 9-2.347 1.675-1.465 3.324-2.669 3.664-2.676.846-.016-.293 8.04-1.488 10.53-3.46 7.206-12.491 14.997-20.688 17.846-5.073 1.764-4.429 3.637 2.441 7.1 6.174 3.113 7.223 3.273 10.347 1.577zm-3.336-40.501c-2.834-.683-2.053-2.272 1.146-2.333 3.327-.063 4.882 1.389 2.517 2.348-.86.349-1.641.584-1.735.522-.093-.062-.961-.304-1.928-.537zm-18.007 31.788c.346-3.652.586-10.624 1.178-34.279.359-14.309.816-26.556 1.016-27.216.201-.659.343-6.513.317-13.008l-.047-11.81-6.863-.558c-3.774-.308-6.999-.418-7.166-.245-.166.174-.152 19.247.031 42.386.263 33.016.607 42.241 1.602 42.858 1.659 1.029 6.968 2.907 8.562 3.029.688.052 1.305-.468 1.37-1.157zm11.091-3.888c4.522-2.182 11.538-8.39 11.504-10.179-.012-.613-.697-1.102-1.521-1.087-.825.016-1.397-.488-1.272-1.12.126-.632-1.338-1.542-3.253-2.022-1.914-.481-5.098-2.244-7.075-3.917l-3.595-3.044-.181 6.316c-.099 3.473.047 6.535.325 6.803.279.267 2.542-.251 5.03-1.152 6.157-2.229 5.747-.684-.642 2.417-5.053 2.454-6.475 4.515-5.231 7.582.741 1.825.931 1.806 5.911-.597zm-24.587-1.789c-.734-1.797-12.921-8.573-15.336-8.527-1.735.033-1.617.381 1.027 3.038 6.233 6.263 16.185 10.08 14.309 5.489zm-.68-6.556c.69-3.027.745-12.266.073-12.253-.352.006-2.052 1.123-3.777 2.481-1.726 1.358-4.665 3.121-6.533 3.917l-3.395 1.447 5.979 2.947c7.378 3.636 7.166 3.595 7.653 1.461zm60.028-21.875c2.314-2.508 4.932-5.715 5.819-7.126 1.588-2.527 1.538-2.641-3.342-7.708-2.724-2.829-5.303-5.287-5.73-5.462-.427-.175-2.778 1.511-5.224 3.748-6.618 6.053-10.717 7.795-18.825 8.001-3.849.098-8.127-.026-9.507-.275-2.294-.413-2.503-.152-2.442 3.047.073 3.856-.056 3.827 7.935 1.78 6.318-1.618 14.978.625 20.48 5.305 2.083 1.772 4.426 3.228 5.208 3.236.782.008 3.315-2.038 5.628-4.546zm-88.708 1.777c.62-.777 3.444-2.462 6.276-3.744 4.224-1.913 6.275-2.248 11.429-1.865 3.455.256 7.133.901 8.175 1.433 2.365 1.209 3.145.436 3.079-3.05l-.052-2.729-8.248.183c-6.318.141-9.335-.29-12.895-1.842-4.318-1.882-11.08-8.008-13.735-12.444-1.057-1.765-1.473-1.532-5.691 3.173-2.503 2.792-4.539 5.658-4.526 6.368.053 2.775 4.306 9.09 8.384 12.448 4.667 3.843 6.087 4.22 7.804 2.069zm111.276-13.336c2.38-.966 1.888-2.053-1.963-4.333-1.926-1.14-5.637-5.157-8.248-8.926-4.238-6.119-5.091-6.846-7.969-6.792-7.014.134-7.277 4.369-.693 11.146 5.007 5.152 8.827 7.526 13.949 8.671 1.658.37 3.09.718 3.184.772.093.055.876-.187 1.74-.538zm-85.847-2.312c2.705-.595 3.281-3.055 3.104-13.244l-.143-8.234-5.977.74-5.977.74-4.595-4.423c-5.709-5.496-6.028-8.378-1.374-12.427 4.478-3.896 6.47-8.366 6.357-14.268-.081-4.279-.592-5.453-3.922-9.01-5.071-5.417-11.624-7.686-20.993-7.269-6.125.272-8.236.909-15.414 4.652-4.575 2.385-10.818 6.08-13.874 8.211-3.056 2.131-9.275 6.467-13.82 9.635C38.576 43.33 29.218 48.791 11.713 56.96L7.76 58.806l2.861 1.43c5.235 2.617 12.981 2.6 19.882-.044 11.656-4.466 42.672-24.799 45.521-29.842 2.333-4.13 3.624-3.099 3.74 2.986.222 11.649 11.037 21.668 23.163 21.458 1.787-.031 3.258.394 3.268.944.011.55-.49 1.009-1.112 1.021-1.813.035-.212 7.513 2.346 10.966 2.957 3.99 9.255 7.747 14.497 8.65 3.866.665 5.556.561 11.284-.699zm109.36-1.506c-.01-.537-1.27-1.705-2.799-2.595-7.221-4.203-12.242-7.789-16.063-11.473-8.359-8.06-8.011-7.885-11.454-5.761-1.667 1.027-3.017 2.603-3 3.5.049 2.57 11.639 12.558 17.512 15.093 5.433 2.345 15.841 3.159 15.804 1.236zm-157.964-.066c1.941-1.029 5.626-3.821 8.188-6.203 7.589-7.057 7.844-9.33 1.172-10.451-3.66-.615-3.957-.43-10.377 6.44-3.635 3.89-7.832 7.898-9.325 8.906-3.137 2.119-3.413 3.278-.926 3.891 2.558.63 7.224-.439 11.268-2.583zm90.454.223c5.828-1.586 11.796-7.055 13.816-12.66 1.315-3.65 1.38-4.794.342-5.997-.705-.818-1.115-1.506-.911-1.528.205-.023 3.814-.204 8.021-.403 6.809-.322 8.118-.715 11.934-3.585 6.634-4.991 10.066-13.473 8.302-20.52-.852-3.401 2.49-1.221 4.072 2.657 1.738 4.26 9.744 11.097 26.348 22.498 13.471 9.25 29.74 12.871 36.63 8.153 3.717-2.545 3.373-4.116-1.18-5.386-9.787-2.731-28.667-13.758-49.539-28.935-26.867-19.536-36.162-23.114-51.309-19.748-3.187.708-9.213 6.513-10.723 10.331-2.768 6.994-.731 15.087 5.304 21.073l3.808 3.777-2.181 3.339c-4.453 6.817-10.209 9.048-17.866 6.925l-2.765-.767.191 10.078.192 10.078 3.267.877c4.544 1.218 9.13 1.136 14.247-.257zm83.876-3.099c1.683-.682 2.144-3.434.57-3.404-1.935.037-22.09-13.603-29.321-19.843-7.746-6.684-9.619-7.536-10.602-4.82-1.465 4.047-.378 6.658 4.867 11.695 12.233 11.748 27.739 19.11 34.486 16.372zm-191.443-.223c2.459-1.313 7.911-5.06 12.116-8.327l7.645-5.94-3.281-3.258c-1.804-1.792-3.637-3.251-4.073-3.243-.436.008-3.12 2.197-5.965 4.864C67.339 61.287 60.058 66.78 54.7 69.615c-5.04 2.666-5.304 3.937-.917 4.408 4.804.516 8.697-.341 13.71-3.018zm-16.614-5.08c5.327-2.67 27.179-17.117 27.163-17.958-.028-1.492-3.54-9.629-4.151-9.618-.428.008-6.489 4.467-13.47 9.908-11.032 8.601-24.663 16.822-27.995 16.886-2.372.045-.814 2.02 2.239 2.839 5.782 1.551 10.111 1.002 16.214-2.057zm104.928-37.104c6.977-8.689 1.403-20.062-9.729-19.85-4.313.082-5.402.549-8.299 3.558-2.857 2.969-3.322 4.145-3.244 8.218.081 4.277.516 5.144 4.324 8.632 4.02 3.68 4.491 3.847 9.278 3.295 4.152-.479 5.506-1.159 7.67-3.853zm-9.535-.697c-.354-.549.283-1.311 1.416-1.694 3.05-1.032 5.586-7.142 3.984-9.601-2.565-3.939-.154-5.649 3.095-2.194 2.406 2.559 2.221 7.547-.394 10.588-2.412 2.805-7.084 4.478-8.101 2.901z"/>
    </svg>
  );
}

const AGE_UNIT_OPTIONS = [
  { value: 'Yrs', label: 'Years' },
  { value: 'Months', label: 'Months' }
];

function formatAge(age, unit = 'Yrs') {
  const n = Number(age);
  if (unit === 'Months') return `${age} ${n === 1 ? 'month' : 'months'}`;
  return `${age} ${n === 1 ? 'year' : 'years'}`;
}

function InlineDropdown({ value = '', options = [], onChange, placeholder = 'Select', className = '' }) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const root = useRef(null);
  const trigger = useRef(null);
  const menu = useRef(null);

  useEffect(() => {
    const outside = (e) => {
      if (root.current && !root.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);

  const normalized = options.map((item) => (typeof item === 'string' ? { value: item, label: item } : item));
  const selected = normalized.find((item) => item.value === value);

  const openMenu = () => {
    setActiveIdx(Math.max(normalized.findIndex((item) => item.value === value), 0));
    setOpen(true);
  };

  const choose = (val) => {
    onChange(val);
    setOpen(false);
    trigger.current?.focus();
  };

  // Keep the keyboard-highlighted option scrolled into view
  useEffect(() => {
    if (!open || activeIdx < 0) return;
    menu.current?.children[activeIdx]?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIdx]);

  const onTriggerKeyDown = (e) => {
    if (!open) return;
    const count = normalized.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % count);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + count) % count);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIdx(count - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (normalized[activeIdx]) choose(normalized[activeIdx].value);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className={`pad-dropdown ${className}`} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={`pad-dropdown-trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onTriggerKeyDown}
        onBlur={() => setOpen(false)}
      >
        <span className={selected ? 'val-text' : 'placeholder-text'}>{selected?.label || placeholder}</span>
        <ChevronDown size={13} className="no-print dropdown-caret" />
      </button>
      {open && (
        <div className="pad-dropdown-menu" role="listbox" ref={menu}>
          {normalized.map((opt, idx) => {
            return (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={value === opt.value}
                key={opt.value}
                title={opt.label}
                className={`pad-dropdown-option ${value === opt.value ? 'is-selected' : ''} ${activeIdx === idx ? 'is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => choose(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Combo box for the medicine table: type any custom value directly, or pick
// one of the preset options. The list opens when you type (filtered), click
// the field / caret, or press Enter / Alt+↓ (full list). Prints only the value.
function ComboCell({ value = '', options, onChange, placeholder, transform, printText, className = '', align = 'center' }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const input = useRef(null);
  const menu = useRef(null);

  const normalized = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const text = String(value || '');
  const q = text.trim().toLowerCase();
  const list =
    showAll || !q
      ? normalized
      : normalized.filter((o) => o.value.toLowerCase().includes(q) || o.label.toLowerCase().includes(q));
  const menuVisible = open && list.length > 0;

  const openAll = () => {
    const current = normalized.findIndex((o) => o.value === text);
    setShowAll(true);
    setActiveIdx(Math.max(current, 0));
    setOpen(true);
  };

  const commit = (val) => onChange(transform ? transform(val) : val);

  const choose = (opt) => {
    commit(opt.value);
    setOpen(false);
    input.current?.focus();
  };

  useEffect(() => {
    if (!menuVisible) return;
    menu.current?.children[activeIdx]?.scrollIntoView({ block: 'nearest' });
  }, [menuVisible, activeIdx]);

  const onKeyDown = (e) => {
    if (!menuVisible) {
      if (e.key === 'Enter' || (e.altKey && e.key === 'ArrowDown') || e.key === 'F4') {
        e.preventDefault();
        openAll();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % list.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + list.length) % list.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (list[activeIdx]) choose(list[activeIdx]);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      setOpen(false);
    }
  };

  const shown = printText !== undefined ? printText : text;

  return (
    <>
      <div className={`pad-combo no-print ${menuVisible ? 'is-open' : ''} ${className}`}>
        <input
          ref={input}
          type="text"
          className={`pad-inline-input pad-combo-input align-${align}`}
          placeholder={placeholder}
          value={text}
          aria-expanded={menuVisible}
          aria-autocomplete="list"
          onChange={(e) => {
            commit(e.target.value);
            setShowAll(false);
            setActiveIdx(0);
            setOpen(!!e.target.value.trim());
          }}
          onMouseDown={() => (open ? setOpen(false) : openAll())}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          tabIndex={-1}
          className="pad-combo-caret"
          aria-label="Show options"
          onMouseDown={(e) => {
            e.preventDefault();
            input.current?.focus();
            if (menuVisible) setOpen(false);
            else openAll();
          }}
        >
          <ChevronDown size={13} />
        </button>
        {menuVisible && (
          <div className="pad-dropdown-menu" role="listbox" ref={menu}>
            {list.map((opt, idx) => (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                key={opt.value}
                title={opt.label}
                aria-selected={text === opt.value}
                className={`pad-dropdown-option ${text === opt.value ? 'is-selected' : ''} ${activeIdx === idx ? 'is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => choose(opt)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <span className="print-only pad-cell-print">{shown}</span>
    </>
  );
}

// Spreadsheet-style arrow-key navigation for the medicine tables.
// Up/Down move to the same column in the previous/next row; Left/Right move
// between the editable columns of the row. In text boxes Left/Right only
// leave the cell when the caret is already at that edge (or all text is selected).
const NAV_FOCUSABLE = 'input:not([type="hidden"]):not([disabled]), .pad-dropdown-trigger';

function navFocusables(container) {
  if (!container) return [];
  return [...container.querySelectorAll(NAV_FOCUSABLE)].filter(
    (el) => !el.closest('.col-del') && el.offsetParent !== null
  );
}

function focusNavTarget(el) {
  if (!el) return;
  el.focus();
  if (el.tagName === 'INPUT' && typeof el.select === 'function') el.select();
}

function handleRxGridKeyDown(e) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;

  const el = e.target;
  if (!el.matches || !el.matches(NAV_FOCUSABLE)) return;
  // Up/Down belong to an open dropdown menu; Left/Right still move cells
  if (el.getAttribute('aria-expanded') === 'true' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return;

  const row = el.closest('.pad-rx-row');
  const tbody = e.currentTarget;
  if (!row || !tbody.contains(row)) return;

  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const forward = e.key === 'ArrowRight';
    if (el.tagName === 'INPUT') {
      const len = el.value.length;
      const { selectionStart: start, selectionEnd: end } = el;
      const allSelected = start === 0 && end === len;
      const atEdge = start === end && (forward ? end === len : start === 0);
      if (len > 0 && !allSelected && !atEdge) return; // normal caret movement
    }
    const items = navFocusables(row);
    const target = items[items.indexOf(el) + (forward ? 1 : -1)];
    if (target) {
      e.preventDefault();
      focusNavTarget(target);
    }
    return;
  }

  // Up / Down: same column in the neighbouring row
  const rows = [...tbody.querySelectorAll(':scope > .pad-rx-row')];
  const targetRow = rows[rows.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1)];
  if (!targetRow) return;
  const cell = [...row.children].find((c) => c.contains(el));
  const colIdx = [...row.children].indexOf(cell);
  const subIdx = navFocusables(cell).indexOf(el);
  const targetCellItems = navFocusables(targetRow.children[colIdx]);
  const target = targetCellItems[Math.min(Math.max(subIdx, 0), targetCellItems.length - 1)];
  e.preventDefault();
  focusNavTarget(target || navFocusables(targetRow)[0]);
}

function MedicineSearch({ value, onChange, onSelectMedicine }) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const root = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    const outside = (e) => {
      if (root.current && !root.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);

  // Real-time search with debounce
  useEffect(() => {
    if (!open || !value || !value.trim()) {
      clearTimeout(debounceRef.current);
      setSuggestions([]);
      setLoading(false);
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const list = await searchMedicines(value);
        setSuggestions(list);
        setHighlightIdx(0);
      } catch (e) {
        console.error('Medicine search error', e);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(debounceRef.current);
  }, [value, open]);

  const handleSelect = (item) => {
    onChange(item.name.toUpperCase());
    if (onSelectMedicine) {
      onSelectMedicine(item);
    }
    setOpen(false);
  };

  return (
    <div className="pad-autocomplete" ref={root}>
      <input
        type="text"
        className="pad-med-input"
        placeholder="Enter medicine name..."
        value={value}
        autoCapitalize="characters"
        style={{ textTransform: 'uppercase' }}
        onChange={(e) => {
          const next = e.target.value.toUpperCase();
          onChange(next);
          setOpen(!!next.trim());
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          const menuVisible = open && suggestions.length > 0;
          if (e.key === 'Escape') setOpen(false);
          // While the suggestion menu is showing, Up/Down move the highlight.
          // Otherwise they bubble up to the table's row navigation.
          if (e.key === 'ArrowDown' && menuVisible) {
            e.preventDefault();
            setHighlightIdx((prev) => (prev + 1) % suggestions.length);
          }
          if (e.key === 'ArrowUp' && menuVisible) {
            e.preventDefault();
            setHighlightIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
          }
          if (e.key === 'Enter' && menuVisible) {
            e.preventDefault();
            handleSelect(suggestions[highlightIdx] || suggestions[0]);
          }
        }}
      />
      {open && suggestions.length > 0 && (
        <div className="pad-dropdown-menu pad-autocomplete-menu" role="listbox">
          {loading && (
            <div className="med-search-hint">
              <Loader2 size={12} className="spin" /> Searching saved medicines...
            </div>
          )}
          {suggestions.map((item, idx) => (
            <button
              type="button"
              role="option"
              key={item.name + idx}
              aria-selected={highlightIdx === idx}
              className={`pad-dropdown-option med-suggestion-option ${highlightIdx === idx ? 'is-selected' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(item)}
            >
              <div className="med-suggestion-info">
                <span className="med-suggestion-name">{item.name}</span>
                {item.source && (
                  <span className={`med-suggestion-source ${item.isSaved || item.source === 'Saved Medicine' ? 'source-saved' : ''}`}>
                    {item.isSaved || item.source === 'Saved Medicine' ? '⭐ Saved Medicine' : item.source}
                  </span>
                )}
              </div>
              {item.type && (
                <span className={`med-type-badge type-${item.type.toLowerCase()}`}>
                  {item.type}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  // Navigation / Role Mode: null (Role Selection Tiles), 'doctor', or 'reception'
  const [role, setRole] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('role') || null;
  });

  const changeRole = (r) => {
    setRole(r);
    const url = new URL(window.location);
    if (r) {
      url.searchParams.set('role', r);
    } else {
      url.searchParams.delete('role');
    }
    window.history.replaceState({}, '', url);
  };

  // Clinic & Doctor Settings
  const savedSettings = (() => {
    try {
      return JSON.parse(localStorage.getItem('doctorSettings') || 'null');
    } catch {
      return null;
    }
  })();
  const oldProfile = (() => {
    try {
      return JSON.parse(localStorage.getItem('doctorProfile') || '{}');
    } catch {
      return {};
    }
  })();

  const [clinicInfo, setClinicInfo] = useState(() => ({
    ...blankClinic,
    ...(savedSettings?.clinic || {}),
    clinic: savedSettings?.clinic?.clinic || oldProfile.clinic || blankClinic.clinic,
    address: savedSettings?.clinic?.address || oldProfile.address || blankClinic.address,
    phone: savedSettings?.clinic?.phone || oldProfile.phone || blankClinic.phone,
    email: savedSettings?.clinic?.email || oldProfile.email || '',
    website: savedSettings?.clinic?.website || oldProfile.website || '',
    pharmacy: savedSettings?.clinic?.pharmacy || blankClinic.pharmacy,
    pharmacyAddress: savedSettings?.clinic?.pharmacyAddress || blankClinic.pharmacyAddress,
    pharmacyPhone: savedSettings?.clinic?.pharmacyPhone || blankClinic.pharmacyPhone
  }));

  const [doctors, setDoctors] = useState(() =>
    normalizeDoctors(savedSettings?.doctors?.length ? savedSettings.doctors : oldProfile.doctorName ? [{ ...blankProfile, ...oldProfile, id: 'legacy' }] : defaultDoctors)
  );
  const [doctorId, setDoctorId] = useState(() => savedSettings?.doctorId || savedSettings?.doctors?.[0]?.id || defaultDoctors[0].id);

  // Live Patient Queue (Synchronous initial load to eliminate latency / empty flash on refresh)
  const [queue, setQueue] = useState(() => getLocalQueue());
  const [currentPatientId, setCurrentPatientId] = useState(() => {
    const initQ = getLocalQueue();
    return initQ.length > 0 ? initQ[0].id : null;
  });

  // Active Doctor Prescription State (Pre-populated synchronously if patient exists in queue)
  const [patient, setPatient] = useState(() => {
    const initQ = getLocalQueue();
    if (initQ.length > 0) {
      const next = initQ[0];
      return {
        name: next.name || '',
        age: next.age || '',
        ageUnit: next.ageUnit || 'Yrs',
        gender: next.gender || 'Male',
        mobile: next.mobile || '',
        date: next.date || getTodayStr()
      };
    }
    return { name: '', age: '', ageUnit: 'Yrs', gender: 'Male', mobile: '', date: getTodayStr() };
  });
  const [vitals, setVitals] = useState(() => {
    const initQ = getLocalQueue();
    if (initQ.length > 0) {
      const next = initQ[0];
      return {
        weight: next.weight || '',
        height: next.height || '',
        expectedWeight: next.expectedWeight || '',
        bsl: next.bsl || '',
        bp: next.bp || '',
        temperature: next.temperature || '',
        pulse: next.pulse || '',
        spo2: next.spo2 || ''
      };
    }
    return { weight: '', height: '', expectedWeight: '', bsl: '', bp: '', temperature: '', pulse: '', spo2: '' };
  });
  const [clinical, setClinical] = useState(() => {
    const initQ = getLocalQueue();
    if (initQ.length > 0 && initQ[0].chief_complaint) {
      return { diagnosis: `C/o: ${initQ[0].chief_complaint}`, notes: '', advice: '', followup: '' };
    }
    return { diagnosis: '', notes: '', advice: '', followup: '' };
  });
  const [rx, setRx] = useState([emptyMedicine()]);
  const [supplements, setSupplements] = useState([emptyMedicine()]);
  const [showSupplements, setShowSupplements] = useState(false);
  const [showMedication, setShowMedication] = useState(true);

  // Modals & UI States
  const [settingsModal, setSettingsModal] = useState(false);
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [toast, setToast] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  // Reception Form State
  const [recPatient, setRecPatient] = useState({
    name: '',
    age: '',
    ageUnit: 'Yrs',
    gender: 'Male',
    mobile: '',
    date: getTodayStr(),
    weight: '',
    height: '',
    expectedWeight: '',
    bsl: '',
    bp: '',
    temperature: '',
    pulse: '',
    spo2: '',
    chief_complaint: ''
  });
  const [recSubmitting, setRecSubmitting] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState(null);
  const lastAppliedEdit = useRef({ id: null, updatedAt: null });

  const profile = { ...(doctors.find((d) => d.id === doctorId) || doctors[0] || blankProfile), ...clinicInfo };
  // Letterhead doctors in settings order: first on the left, second on the right
  const headerDoctors = doctors.slice(0, MAX_DOCTORS);
  const watermarkStyle = {
    '--rx-watermark': clinicInfo.watermark ? `url(${JSON.stringify(clinicInfo.watermark)})` : 'none',
    '--rx-watermark-opacity': clinicInfo.watermarkOpacity ?? blankClinic.watermarkOpacity
  };

  const notify = (m) => {
    setToast(m);
    setTimeout(() => setToast(''), 2800);
  };

  // PWA beforeinstallprompt handler
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      notify('Prescribe app installed!');
    }
    setInstallPrompt(null);
  };

  // Subscribe to Live Queue (Fast Polling + Multi-Tab Broadcast + Zero-Latency Local Cache)
  useEffect(() => {
    const unsubscribe = subscribeToQueue((updatedQueue) => {
      setQueue(updatedQueue);
    });
    return () => unsubscribe();
  }, []);

  // Load Settings from JSON File / API to keep updated for all time
  useEffect(() => {
    let isMounted = true;
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data && (data.clinic || data.doctors)) {
            if (data.clinic) setClinicInfo(normalizeClinic(data.clinic));
            if (data.doctors && data.doctors.length) setDoctors(normalizeDoctors(data.doctors));
            if (data.doctorId) setDoctorId(data.doctorId);
            localStorage.setItem('doctorSettings', JSON.stringify(data));
            return;
          }
        }
      } catch (err) {
        // Continue to static fallback
      }

      try {
        const staticRes = await fetch('/settings.json');
        if (staticRes.ok) {
          const data = await staticRes.json();
          if (isMounted && data && (data.clinic || data.doctors)) {
            if (data.clinic) setClinicInfo(normalizeClinic(data.clinic));
            if (data.doctors && data.doctors.length) setDoctors(normalizeDoctors(data.doctors));
            if (data.doctorId) setDoctorId(data.doctorId);
            localStorage.setItem('doctorSettings', JSON.stringify(data));
          }
        }
      } catch (err) {
        console.warn('Could not load settings.json', err);
      }
    };
    fetchSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  // Synchronize Doctor Pad with current / first waiting patient in queue
  useEffect(() => {
    if (role !== 'doctor') return;

    if (queue.length > 0) {
      // Check if currentPatientId is still valid and present in queue
      const currentExists = queue.some((p) => String(p.id) === String(currentPatientId));

      // If current patient is not in queue (deleted/dismissed/completed) or no patient active yet:
      if (!currentExists || !currentPatientId) {
        const next = queue[0];
        setCurrentPatientId(next.id);
        // Automatically populate patient info and vitals from reception intake!
        setPatient({
          name: next.name || '',
          age: next.age || '',
          ageUnit: next.ageUnit || 'Yrs',
          gender: next.gender || 'Male',
          mobile: next.mobile || '',
          date: next.date || getTodayStr()
        });
        setVitals({
          weight: next.weight || '',
          height: next.height || '',
          expectedWeight: next.expectedWeight || '',
          bsl: next.bsl || '',
          bp: next.bp || '',
          temperature: next.temperature || '',
          pulse: next.pulse || '',
          spo2: next.spo2 || ''
        });
        setClinical({
          diagnosis: next.chief_complaint ? `C/o: ${next.chief_complaint}` : '',
          notes: '',
          advice: '',
          followup: ''
        });
        setRx([emptyMedicine()]);
        setSupplements([emptyMedicine()]);
        setShowSupplements(false);
        setShowMedication(true);

        if (next.status !== 'with_doctor') {
          updatePatientStatus(next.id, 'with_doctor');
        }
      } else {
        // Reception edited the patient currently on the pad: pull in the new details
        const rec = queue.find((p) => String(p.id) === String(currentPatientId));
        const seen = lastAppliedEdit.current;
        if (rec?.updatedAt && !(seen.id === rec.id && seen.updatedAt === rec.updatedAt)) {
          lastAppliedEdit.current = { id: rec.id, updatedAt: rec.updatedAt };
          setPatient((s) => ({
            ...s,
            name: rec.name || '',
            age: rec.age || '',
            ageUnit: rec.ageUnit || 'Yrs',
            gender: rec.gender || s.gender,
            mobile: rec.mobile || s.mobile,
            date: rec.date || s.date
          }));
          setVitals((v) => ({
            ...v,
            weight: rec.weight || '',
            height: rec.height || '',
            expectedWeight: rec.expectedWeight || '',
            bsl: rec.bsl || '',
            bp: rec.bp || '',
            temperature: rec.temperature || '',
            pulse: rec.pulse || '',
            spo2: rec.spo2 || ''
          }));
        }
      }
    } else {
      // Queue is completely empty! Clean up doctor's prescription pad.
      if (currentPatientId || patient.name) {
        setCurrentPatientId(null);
        setPatient({ name: '', age: '', ageUnit: 'Yrs', gender: 'Male', mobile: '', date: getTodayStr() });
        setVitals({ weight: '', height: '', expectedWeight: '', bsl: '', bp: '', temperature: '', pulse: '', spo2: '' });
        setClinical({ diagnosis: '', notes: '', advice: '', followup: '' });
        setRx([emptyMedicine()]);
        setSupplements([emptyMedicine()]);
        setShowSupplements(false);
        setShowMedication(true);
      }
    }
  }, [queue, currentPatientId, role]);

  const changePatient = (key) => (e) =>
    setPatient((s) => ({
      ...s,
      [key]: key === 'name' ? e.target.value.toUpperCase() : e.target.value
    }));
  const changeVitals = (key) => (e) => setVitals((s) => ({ ...s, [key]: e.target.value }));
  const changeClinical = (key) => (e) => setClinical((s) => ({ ...s, [key]: e.target.value }));
  // Row operations shared by the medicine and supplement tables
  const makeRxOps = (setList) => ({
    update: (i, k, v) =>
      setList((a) =>
        a.map((m, n) => {
          if (n !== i) return m;
          const val = (k === 'name' || k === 'qty') && typeof v === 'string' ? v.toUpperCase() : v;
          return { ...m, [k]: val };
        })
      ),
    add: () => setList((a) => [...a, emptyMedicine()]),
    remove: (index) => setList((a) => (a.length > 1 ? a.filter((_, n) => n !== index) : [emptyMedicine()]))
  });

  const renderMedTable = (list, setList, nameLabel, addLabel) => {
    const ops = makeRxOps(setList);
    return (
      <>
        <div className="pad-rx-table">
          <div className="pad-rx-thead">
            <div className="col-num">#</div>
            <div className="col-name">{nameLabel}</div>
            <div className="col-type">Type</div>
            <div className="col-dose">Dosage</div>
            <div className="col-freq">Frequency</div>
            <div className="col-dur">Days</div>
            <div className="col-qty">No. of Tablets / Bottles</div>
            <div className="col-timing">Timing / Instructions</div>
            <div className="col-del no-print"></div>
          </div>

          <div className="pad-rx-tbody" onKeyDown={handleRxGridKeyDown}>
            {list.map((m, index) => {
              const hasAnyMed = list.some((item) => item.name && item.name.trim());
              const isTrailingEmpty = hasAnyMed && (!m.name || !m.name.trim());
              return (
                <div className={`pad-rx-row ${isTrailingEmpty ? 'rx-row-empty' : ''}`} key={index}>
                  <div className="col-num">
                    <span className="row-number">{index + 1}</span>
                  </div>

                <div className="col-name">
                  <MedicineSearch
                    value={m.name}
                    onChange={(val) => ops.update(index, 'name', val)}
                    onSelectMedicine={(med) => {
                      setList((list) =>
                        list.map((item, n) => {
                          if (n !== index) return item;
                          // Refill every column the doctor saved for this medicine
                          return {
                            ...item,
                            name: med.name,
                            type: med.type || item.type,
                            frequency: med.frequency || item.frequency,
                            duration: med.duration || item.duration,
                            qty: med.qty || item.qty,
                            timing: med.timing || item.timing,
                            custom: {},
                            frequencyCustom: false
                          };
                        })
                      );
                    }}
                  />
                </div>

                <div className="col-type">
                  <ComboCell
                    value={m.type}
                    options={types}
                    onChange={(val) => ops.update(index, 'type', val)}
                    placeholder="Type"
                  />
                </div>

                <div className="col-dose">
                  <div className="pad-dose-wrap no-print">
                    <input
                      type="text"
                      className="pad-inline-input"
                      placeholder="e.g. 1"
                      value={m.dosage}
                      onChange={(e) => ops.update(index, 'dosage', e.target.value)}
                    />
                  </div>
                  <span className="print-only pad-cell-print">{formatDosage(m.dosage, m.type)}</span>
                </div>

                <div className="col-freq">
                  <ComboCell
                    value={m.frequency}
                    options={frequencies}
                    onChange={(val) => ops.update(index, 'frequency', val)}
                    transform={zeroToX}
                    printText={zeroToX(m.frequency)}
                    placeholder="e.g. 1-X-1"
                  />
                </div>

                <div className="col-dur">
                  <ComboCell
                    value={m.duration}
                    options={durationOptions}
                    onChange={(val) => ops.update(index, 'duration', val)}
                    printText={formatDaysForPrint(m.duration)}
                    placeholder="Days"
                  />
                </div>

                <div className="col-qty">
                  <ComboCell
                    value={m.qty || ''}
                    options={qtyOptions}
                    onChange={(val) => ops.update(index, 'qty', val)}
                    placeholder="Qty"
                  />
                </div>

                <div className="col-timing">
                  <ComboCell
                    value={m.timing}
                    options={timings}
                    onChange={(val) => ops.update(index, 'timing', val)}
                    placeholder="Timing"
                    align="left"
                  />
                </div>

                <div className="col-del no-print">
                  <button
                    type="button"
                    className="pad-del-btn"
                    title="Remove this medicine"
                    onClick={() => ops.remove(index)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        </div>

        <div className="pad-add-wrap no-print">
          <button type="button" className="pad-add-med-btn" onClick={ops.add}>
            <Plus size={16} /> {addLabel}
          </button>
        </div>
      </>
    );
  };

  const exportSettingsJson = () => {
    const currentSettings = { clinic: clinicInfo, doctors, doctorId, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(currentSettings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'settings.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('settings.json downloaded');
  };

  const importSettingsJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = JSON.parse(evt.target.result);
        if (data.clinic) setClinicInfo(normalizeClinic(data.clinic));
        if (data.doctors && data.doctors.length) setDoctors(normalizeDoctors(data.doctors));
        if (data.doctorId) setDoctorId(data.doctorId);
        notify('Settings loaded from JSON. Click Save to apply.');
      } catch (err) {
        notify('Invalid JSON file format');
      }
    };
    reader.readAsText(file);
  };

  const uploadBrandImage = (key) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await imageFileToDataUrl(file);
      setClinicInfo((s) => ({ ...s, [key]: dataUrl }));
    } catch (err) {
      notify(err.message || 'Could not load the image');
    }
  };

  const saveProfile = async () => {
    const newSettings = { clinic: clinicInfo, doctors, doctorId, updatedAt: new Date().toISOString() };
    localStorage.setItem('doctorSettings', JSON.stringify(newSettings));
    localStorage.setItem('doctorProfile', JSON.stringify(profile));
    setSettingsModal(false);
    notify('Clinic and doctor profiles saved');

    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSettings)
      });
    } catch (e) {
      console.warn('Failed to save settings to server', e);
    }
  };

  const blankRecPatient = () => ({
    name: '',
    age: '',
    ageUnit: 'Yrs',
    gender: 'Male',
    mobile: '',
    date: getTodayStr(),
    weight: '',
    height: '',
    expectedWeight: '',
    bsl: '',
    bp: '',
    temperature: '',
    pulse: '',
    spo2: '',
    chief_complaint: ''
  });

  // Load a queued patient into the intake form for editing
  const startEditPatient = (p) => {
    setEditingPatientId(p.id);
    const blank = blankRecPatient();
    setRecPatient(Object.fromEntries(Object.keys(blank).map((k) => [k, p[k] ?? blank[k]])));
    document.querySelector('.reception-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => document.getElementById('rec-patient-name')?.focus(), 50);
  };

  const cancelEditPatient = () => {
    setEditingPatientId(null);
    setRecPatient(blankRecPatient());
  };

  // Receptionist submits patient intake
  const handleReceptionSubmit = async (e, openInDoctor = false) => {
    e?.preventDefault();
    if (!recPatient.name.trim()) {
      notify('Please enter the patient name');
      document.getElementById('rec-patient-name')?.focus();
      return;
    }

    if (editingPatientId) {
      setRecSubmitting(true);
      try {
        const updated = await updatePatientDetails(editingPatientId, recPatient);
        if (!updated) {
          notify('This patient is no longer in the queue');
        } else {
          setQueue((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          notify(`Patient "${updated.name}" updated`);
        }
        setEditingPatientId(null);
        setRecPatient(blankRecPatient());
      } catch (err) {
        console.error('Failed to update patient:', err);
        notify('Failed to update patient. Please retry.');
      } finally {
        setRecSubmitting(false);
      }
      return;
    }

    setRecSubmitting(true);
    try {
      const added = await enqueuePatient(recPatient);
      
      // 1. Immediately update queue in current state with zero latency
      setQueue((prev) => {
        const remaining = prev.filter((p) => p.id !== added.id);
        return [...remaining, added];
      });

      // 2. Direct populate prescription state so it appears on doctor site immediately!
      if (!currentPatientId || currentPatientId === added.id || openInDoctor) {
        setCurrentPatientId(added.id);
        setPatient({
          name: added.name || '',
          age: added.age || '',
          ageUnit: added.ageUnit || 'Yrs',
          gender: added.gender || 'Male',
          mobile: added.mobile || '',
          date: added.date || getTodayStr()
        });
        setVitals({
          weight: added.weight || '',
          height: added.height || '',
          expectedWeight: added.expectedWeight || '',
          bsl: added.bsl || '',
          bp: added.bp || '',
          temperature: added.temperature || '',
          pulse: added.pulse || '',
          spo2: added.spo2 || ''
        });
        if (added.chief_complaint) {
          setClinical((c) => ({
            ...c,
            diagnosis: c.diagnosis ? c.diagnosis : `C/o: ${added.chief_complaint}`
          }));
        }
      }

      notify(`Patient "${recPatient.name}" sent to Doctor!`);

      // Reset intake form for next patient
      setRecPatient({
        name: '',
        age: '',
        ageUnit: 'Yrs',
        gender: 'Male',
        mobile: '',
        date: getTodayStr(),
        weight: '',
        height: '',
        expectedWeight: '',
        bsl: '',
        bp: '',
        temperature: '',
        pulse: '',
        spo2: '',
        chief_complaint: ''
      });

      if (openInDoctor) {
        changeRole('doctor');
      } else {
        document.getElementById('rec-patient-name')?.focus();
      }
    } catch (err) {
      console.error('Failed to enqueue patient:', err);
      notify('Failed to add patient. Please retry.');
    } finally {
      setRecSubmitting(false);
    }
  };

  /**
   * DOCTOR SUBMIT & PRINT CYCLE:
   * 1. Trigger print
   * 2. Delete / purge patient record completely (zero retention requirement)
   * 3. Clear doctor fields & automatically advance to the next patient in queue!
   */
  const handleDoctorSubmitAndPrint = async () => {
    if (!patient.name.trim()) {
      notify('No active patient name on the prescription');
      document.getElementById('pad-patient-name')?.focus();
      return;
    }

    // Permanently save all prescribed medicines into custom-medicines.json forever!
    saveMedicinesList([...rx, ...supplements]);

    // Trigger browser print
    window.print();

    // EPHEMERAL QUEUE: Purge data immediately after printing
    const finishedId = currentPatientId;
    if (finishedId) {
      await completeAndRemovePatient(finishedId);
      notify('Prescription printed! Advancing to next patient...');
    }

    // Reset medicine & clinical notes for next patient
    setClinical({ diagnosis: '', notes: '', advice: '', followup: '' });
    setRx([emptyMedicine()]);
    setSupplements([emptyMedicine()]);
    setShowSupplements(false);

    // Next patient will automatically be loaded by queue useEffect!
    const remaining = queue.filter((p) => p.id !== finishedId);
    if (remaining.length > 0) {
      const next = remaining[0];
      setCurrentPatientId(next.id);
      setPatient({
        name: next.name || '',
        age: next.age || '',
        ageUnit: next.ageUnit || 'Yrs',
        gender: next.gender || 'Male',
        mobile: next.mobile || '',
        date: next.date || getTodayStr()
      });
      setVitals({
        weight: next.weight || '',
        height: next.height || '',
        expectedWeight: next.expectedWeight || '',
        bsl: next.bsl || '',
        bp: next.bp || '',
        temperature: next.temperature || '',
        pulse: next.pulse || '',
        spo2: next.spo2 || ''
      });
      updatePatientStatus(next.id, 'with_doctor');
    } else {
      setCurrentPatientId(null);
      setPatient({ name: '', age: '', ageUnit: 'Yrs', gender: 'Male', mobile: '', date: getTodayStr() });
      setVitals({ weight: '', height: '', expectedWeight: '', bsl: '', bp: '', temperature: '', pulse: '', spo2: '' });
    }
  };

  /**
   * DISMISS PATIENT (NOT PRESENT / NO-SHOW):
   * Purges patient from queue and immediately advances to the next waiting patient.
   */
  const handleDismissPatient = async () => {
    const patientName = patient.name.trim() || 'Current patient';
    const dismissId = currentPatientId;

    if (!dismissId && !patient.name.trim()) {
      notify('No active patient to dismiss');
      return;
    }

    // If doctor has already filled prescription notes/medicines, prompt to prevent accidental data loss
    const hasEnteredData = rx.some((r) => r.name?.trim()) || supplements.some((r) => r.name?.trim()) || clinical.diagnosis?.trim() || clinical.notes?.trim();
    if (hasEnteredData) {
      if (!window.confirm(`Dismiss ${patientName}? Entered medicines and notes will be discarded.`)) {
        return;
      }
    }

    if (dismissId) {
      await removePatient(dismissId);
    }

    // Reset prescription fields
    setClinical({ diagnosis: '', notes: '', advice: '', followup: '' });
    setRx([emptyMedicine()]);
    setSupplements([emptyMedicine()]);
    setShowSupplements(false);

    // Check remaining patients in queue
    const remaining = queue.filter((p) => p.id !== dismissId);
    if (remaining.length > 0) {
      const next = remaining[0];
      setCurrentPatientId(next.id);
      setPatient({
        name: next.name || '',
        age: next.age || '',
        ageUnit: next.ageUnit || 'Yrs',
        gender: next.gender || 'Male',
        mobile: next.mobile || '',
        date: next.date || getTodayStr()
      });
      setVitals({
        weight: next.weight || '',
        height: next.height || '',
        expectedWeight: next.expectedWeight || '',
        bsl: next.bsl || '',
        bp: next.bp || '',
        temperature: next.temperature || '',
        pulse: next.pulse || '',
        spo2: next.spo2 || ''
      });
      updatePatientStatus(next.id, 'with_doctor');
      notify(`${patientName} dismissed. Next patient "${next.name}" loaded.`);
    } else {
      setCurrentPatientId(null);
      setPatient({ name: '', age: '', ageUnit: 'Yrs', gender: 'Male', mobile: '', date: getTodayStr() });
      setVitals({ weight: '', height: '', expectedWeight: '', bsl: '', bp: '', temperature: '', pulse: '', spo2: '' });
      notify(`${patientName} dismissed. No more patients in queue.`);
    }
  };

  const handleDownloadPdf = async () => {
    if (!patient.name.trim()) {
      notify('Please enter a patient name first');
      document.getElementById('pad-patient-name')?.focus();
      return;
    }

    setPdfBusy(true);
    setIsExporting(true);

    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      await document.fonts?.ready;
      await new Promise((resolve) => setTimeout(resolve, 80));

      const node = document.getElementById('prescription');
      const canvas = await html2canvas(node, {
        scale: 3,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const marginX = 4;
      const marginY = 4;
      const availWidth = pageWidth - marginX * 2;
      const availHeight = pageHeight - marginY * 2;
      const ratio = Math.min(availWidth / canvas.width, availHeight / canvas.height);
      const width = canvas.width * ratio;
      const height = canvas.height * ratio;
      const x = (pageWidth - width) / 2;
      const y = marginY;

      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, width, height, undefined, 'FAST');
      const safeName = (patient.name.trim() || 'patient').replace(/[^\p{L}\p{N}-]+/gu, '-');
      pdf.save(`Prescription-${safeName}-${patient.date || getTodayStr()}.pdf`);
      notify('PDF downloaded successfully');
    } catch (error) {
      console.error('PDF export failed', error);
      notify('Could not create the PDF. Please try Print instead.');
    } finally {
      setIsExporting(false);
      setPdfBusy(false);
    }
  };

  const handleSelectQueuePatient = (p) => {
    setCurrentPatientId(p.id);
    setPatient({
      name: p.name || '',
      age: p.age || '',
      ageUnit: p.ageUnit || 'Yrs',
      gender: p.gender || 'Male',
      mobile: p.mobile || '',
      date: p.date || getTodayStr()
    });
    setVitals({
      weight: p.weight || '',
      height: p.height || '',
      expectedWeight: p.expectedWeight || '',
      bsl: p.bsl || '',
      bp: p.bp || '',
      temperature: p.temperature || '',
      pulse: p.pulse || '',
      spo2: p.spo2 || ''
    });
    updatePatientStatus(p.id, 'with_doctor');
    setShowQueueDrawer(false);
    notify(`Loaded patient: ${p.name}`);
  };

  const handleManualSkip = async () => {
    if (!currentPatientId) return;
    // Move current patient to the end of queue
    const current = queue.find((p) => p.id === currentPatientId);
    if (current) {
      updatePatientStatus(currentPatientId, 'waiting');
      const nextPatients = queue.filter((p) => p.id !== currentPatientId);
      if (nextPatients.length > 0) {
        handleSelectQueuePatient(nextPatients[0]);
      } else {
        notify('No other patients waiting in queue');
      }
    }
  };


  return (
    <>
      {/* Top Application Bar */}
      <header className="topbar no-print">
        <div className="brand" onClick={() => changeRole(null)} style={{ cursor: 'pointer' }} title="Back to Role Selection">
          <div className="brandmark">
            <Stethoscope size={21} />
          </div>
          <div>
            <strong>
              prescribe<span>.</span>
            </strong>
            <small>{role ? (role === 'reception' ? 'Reception Desk' : 'Doctor Pad') : 'Clinic Studio'}</small>
          </div>
        </div>

        <div className="top-actions">
          {/* Back to Role Selection Button */}
          {role && (
            <button
              type="button"
              className="btn btn-quiet switch-role-btn"
              onClick={() => changeRole(null)}
              title="Return to Role Selection Tiles"
            >
              <ArrowLeftRight size={14} />
              <span className="switch-role-txt">Switch Role</span>
            </button>
          )}

          {/* Doctor Switcher (Visible in Doctor Mode) */}
          {role === 'doctor' && doctors.length > 1 && (
            <label className="doctor-switch">
              <InlineDropdown
                className="doctor-dropdown"
                value={doctorId}
                options={doctors.map((d, i) => ({ value: d.id, label: d.doctorName || `Doctor ${i + 1}` }))}
                onChange={setDoctorId}
                placeholder="Choose doctor"
              />
            </label>
          )}

          {/* Queue Drawer Toggle in Doctor Mode */}
          {role === 'doctor' && (
            <button
              className="btn btn-quiet queue-toggle-btn"
              onClick={() => setShowQueueDrawer((v) => !v)}
              title="View Waiting Queue"
            >
              <Users size={16} />
              <span className="queue-txt">Queue ({queue.length})</span>
            </button>
          )}

          {/* PWA Install Button (Never shown in Doctor Mode) */}
          {installPrompt && role !== 'doctor' && (
            <button className="btn btn-install" onClick={handleInstallApp}>
              <ArrowDownToLine size={15} /> Install App
            </button>
          )}

          <button className="btn btn-quiet" onClick={() => setSettingsModal(true)}>
            <Settings size={16} /> Settings
          </button>

          {role === 'doctor' && (
            <>
              <button className="btn btn-outline" onClick={handleDownloadPdf} disabled={pdfBusy}>
                <ArrowDownToLine size={15} /> {pdfBusy ? 'PDF…' : 'PDF'}
              </button>
              <button className="btn btn-primary" onClick={handleDoctorSubmitAndPrint}>
                <Printer size={16} /> Submit &amp; Print
              </button>
            </>
          )}
        </div>
      </header>

      {/* ============================================================ */}
      {/* ROLE SELECTION TILES SCREEN: Displayed When Opening Website  */}
      {/* ============================================================ */}
      {!role && (
        <main className="role-portal-main">
          <div className="role-portal-container">
            <div className="role-portal-head">
              <div className="role-portal-brand">
                <div className="role-portal-logo">
                  <Stethoscope size={32} />
                </div>
                <div>
                  <h1>{profile.clinic || 'Ayush Clinic'}</h1>
                  <p>{profile.address || 'Clinic Management & Digital Prescription Studio'}</p>
                </div>
              </div>
              <div className="role-portal-badge">
                <ShieldCheck size={14} /> Private &amp; Offline Ready
              </div>
            </div>

            <div className="role-portal-instruction">
              <h2>Select Workspace Role</h2>
              <p>Choose your workspace role to begin managing clinic intake or writing prescriptions:</p>
            </div>

            {/* TWO LARGE INTERACTIVE OPTION TILES */}
            <div className="role-tiles-grid">
              {/* Option Tile 1: Reception Desk */}
              <div className="role-tile-card reception-tile" onClick={() => changeRole('reception')}>
                <div className="role-tile-top">
                  <div className="role-tile-icon-wrap rec-icon-bg">
                    <UserPlus size={36} />
                  </div>
                  <span className="role-tile-tag rec-tag">Intake &amp; Vitals</span>
                </div>

                <div className="role-tile-content">
                  <h3>Reception Desk</h3>
                  <p>Register incoming patients, record initial vitals (Blood pressure, Weight, Pulse, Temp, SpO₂), and send directly to the doctor's live queue.</p>
                </div>

                <div className="role-tile-footer">
                  <div className="role-tile-status">
                    <Users size={15} />
                    <span>{queue.length > 0 ? `${queue.length} Patients in Queue` : 'Queue is Ready'}</span>
                  </div>
                  <button type="button" className="role-tile-btn rec-btn">
                    <span>Open Reception Desk</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>

              {/* Option Tile 2: Doctor Pad */}
              <div className="role-tile-card doctor-tile" onClick={() => changeRole('doctor')}>
                <div className="role-tile-top">
                  <div className="role-tile-icon-wrap doc-icon-bg">
                    <Stethoscope size={36} />
                  </div>
                  <span className="role-tile-tag doc-tag">Consultation</span>
                </div>

                <div className="role-tile-content">
                  <h3>Doctor Pad</h3>
                  <p>Digital prescription pad. Automatically loads waiting patients one by one. Prescribe medicines, clinical diagnosis, print &amp; advance.</p>
                </div>

                <div className="role-tile-footer">
                  <div className="role-tile-status">
                    <HeartPulse size={15} />
                    <span>{queue.length > 0 ? `${queue.length} Waiting for Doctor` : 'Ready for Consultations'}</span>
                  </div>
                  <button type="button" className="role-tile-btn doc-btn">
                    <span>Open Doctor Pad</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* Utilities / Settings Footer */}
            <div className="role-portal-foot-actions">
              <button type="button" className="btn btn-quiet" onClick={() => setSettingsModal(true)}>
                <Settings size={15} />
                <span>Clinic &amp; Doctor Settings</span>
              </button>
              {installPrompt && (
                <button type="button" className="btn btn-install" onClick={handleInstallApp}>
                  <ArrowDownToLine size={15} />
                  <span>Install App on Device</span>
                </button>
              )}
            </div>
          </div>
        </main>
      )}

      {/* ============================================================ */}
      {/* RECEPTION VIEW: Patient Registration & Live Queue Management */}
      {/* ============================================================ */}
      {role === 'reception' && (
        <main className="reception-main">
          <div className="reception-container">
            {/* Left Column: Patient Intake Form */}
            <section className="reception-form-card">
              <div className="reception-head">
                <div className="rec-icon-badge">
                  <UserPlus size={22} />
                </div>
                <div>
                  <h2>{editingPatientId ? 'Edit Patient Details' : 'Patient Intake Desk'}</h2>
                  <p>Register incoming patient &amp; record initial vitals. Patient will instantly appear on Doctor's Pad.</p>
                </div>
              </div>

              <form onSubmit={handleReceptionSubmit} className="rec-form">
                <div className="rec-section-title">Patient Identification</div>
                <div className="rec-grid cols-2">
                  <label className="rec-field span-2">
                    <span>Patient Full Name <b className="req">*</b></span>
                    <input
                      id="rec-patient-name"
                      type="text"
                      className="rec-input name-input"
                      placeholder="e.g. RAHUL ASHOK SHARMA"
                      value={recPatient.name}
                      autoCapitalize="characters"
                      style={{ textTransform: 'uppercase' }}
                      onChange={(e) => setRecPatient((s) => ({ ...s, name: e.target.value.toUpperCase() }))}
                      required
                      autoComplete="off"
                    />
                  </label>

                  <label className="rec-field">
                    <span>Age</span>
                    <div className="rec-unit-input">
                      <input
                        type="number"
                        min="0"
                        className="rec-input"
                        placeholder="e.g. 34"
                        value={recPatient.age}
                        onChange={(e) => setRecPatient((s) => ({ ...s, age: e.target.value }))}
                      />
                      <InlineDropdown
                        value={recPatient.ageUnit || 'Yrs'}
                        options={AGE_UNIT_OPTIONS}
                        onChange={(val) => setRecPatient((s) => ({ ...s, ageUnit: val }))}
                        className="rec-dropdown rec-age-unit"
                      />
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Date</span>
                    <input
                      type="date"
                      className="rec-input"
                      value={recPatient.date}
                      onChange={(e) => setRecPatient((s) => ({ ...s, date: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="rec-section-title">
                  <span>Initial Vitals (Optional)</span>
                  <small>Enter any available readings</small>
                </div>

                <div className="rec-grid cols-3">
                  <label className="rec-field">
                    <span>Weight (Wt)</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="65"
                        value={recPatient.weight}
                        onChange={(e) => setRecPatient((s) => ({ ...s, weight: e.target.value }))}
                      />
                      <span>kg</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Height (Ht)</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="172"
                        value={recPatient.height}
                        onChange={(e) => setRecPatient((s) => ({ ...s, height: e.target.value }))}
                      />
                      <span>cm</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Expected Weight (Exp. Wt)</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="60"
                        value={recPatient.expectedWeight}
                        onChange={(e) => setRecPatient((s) => ({ ...s, expectedWeight: e.target.value }))}
                      />
                      <span>kg</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Blood Sugar (BSL)</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="110"
                        value={recPatient.bsl}
                        onChange={(e) => setRecPatient((s) => ({ ...s, bsl: e.target.value }))}
                      />
                      <span>mg/dL</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Blood Pressure (BP)</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="120/80"
                        value={recPatient.bp}
                        onChange={(e) => setRecPatient((s) => ({ ...s, bp: e.target.value }))}
                      />
                      <span>mmHg</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Pulse</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="74"
                        value={recPatient.pulse}
                        onChange={(e) => setRecPatient((s) => ({ ...s, pulse: e.target.value }))}
                      />
                      <span>bpm</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>Temperature</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="98.4"
                        value={recPatient.temperature}
                        onChange={(e) => setRecPatient((s) => ({ ...s, temperature: e.target.value }))}
                      />
                      <span>°F</span>
                    </div>
                  </label>

                  <label className="rec-field">
                    <span>SpO₂</span>
                    <div className="rec-unit-input">
                      <input
                        type="text"
                        className="rec-input"
                        placeholder="99"
                        value={recPatient.spo2}
                        onChange={(e) => setRecPatient((s) => ({ ...s, spo2: e.target.value }))}
                      />
                      <span>%</span>
                    </div>
                  </label>
                </div>

                {editingPatientId ? (
                <div className="rec-actions">
                  <button type="submit" className="btn btn-primary btn-large" disabled={recSubmitting}>
                    <Save size={18} />
                    <span>Save Changes</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-large"
                    disabled={recSubmitting}
                    onClick={cancelEditPatient}
                  >
                    <X size={18} />
                    <span>Cancel Edit</span>
                  </button>
                </div>
                ) : (
                <div className="rec-actions">
                  <button type="submit" className="btn btn-primary btn-large" disabled={recSubmitting}>
                    <UserPlus size={18} />
                    <span>Send to Doctor's Queue</span>
                    <ArrowRight size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-large rec-open-btn"
                    disabled={recSubmitting}
                    onClick={(e) => handleReceptionSubmit(e, true)}
                    title="Send patient to queue and immediately open doctor's prescription"
                  >
                    <Stethoscope size={18} />
                    <span>Send &amp; Open in Doctor Pad</span>
                  </button>
                </div>
                )}
              </form>
            </section>

            {/* Right Column: Live Waiting Queue */}
            <aside className="reception-queue-card">
              <div className="queue-header">
                <div>
                  <h3>Live Waiting Queue</h3>
                  <small>Patients waiting for doctor</small>
                </div>
                <span className="queue-count-badge">
                  <Users size={14} /> {queue.length} Waiting
                </span>
              </div>

              {queue.length === 0 ? (
                <div className="queue-empty-state">
                  <div className="empty-pulse">
                    <UserCheck size={36} />
                  </div>
                  <strong>Queue is currently clear</strong>
                  <p>Register incoming patients on the left. They will appear here and sync directly to the doctor's screen.</p>
                </div>
              ) : (
                <div className="queue-list">
                  {queue.map((p, index) => {
                    const isWithDoc = p.status === 'with_doctor';
                    return (
                      <div className={`queue-item ${isWithDoc ? 'with-doctor' : ''} ${editingPatientId === p.id ? 'is-editing' : ''}`} key={p.id}>
                        <div className="queue-token">#{index + 1}</div>
                        <div className="queue-info">
                          <div className="queue-top">
                            <strong>{p.name}</strong>
                            {isWithDoc ? (
                              <span className="status-badge active">With Doctor</span>
                            ) : (
                              <span className="status-badge waiting">Waiting</span>
                            )}
                          </div>
                          <div className="queue-meta">
                            <span>{[p.age && formatAge(p.age, p.ageUnit), p.gender].filter(Boolean).join(' · ')}</span>
                            {p.mobile && <span>Ph: {p.mobile}</span>}
                          </div>
                          {(p.weight || p.bp || p.temperature || p.pulse || p.spo2) && (
                            <div className="queue-vitals">
                              {p.bp && <span>BP: <b>{p.bp}</b></span>}
                              {p.weight && <span>Wt: <b>{p.weight}kg</b></span>}
                              {p.pulse && <span>Pulse: <b>{p.pulse}</b></span>}
                              {p.spo2 && <span>SpO₂: <b>{p.spo2}%</b></span>}
                            </div>
                          )}
                          {p.chief_complaint && (
                            <div className="queue-complaint">
                              <em>C/o: {p.chief_complaint}</em>
                            </div>
                          )}
                        </div>
                        <div className="queue-actions-cell">
                          <button
                            type="button"
                            className="btn btn-quiet btn-xs queue-attend-btn"
                            title="Open patient on prescription pad"
                            onClick={() => {
                              handleSelectQueuePatient(p);
                              changeRole('doctor');
                            }}
                          >
                            <Stethoscope size={13} />
                            <span>Prescribe</span>
                          </button>
                        </div>
                        <div className="queue-btn-row">
                          <button
                            type="button"
                            className="queue-big-btn queue-edit-btn"
                            title="Edit patient details"
                            onClick={() => startEditPatient(p)}
                          >
                            <Pencil size={16} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="queue-big-btn queue-del-btn"
                            title="Cancel/Remove patient from queue"
                            onClick={async () => {
                              if (confirm(`Remove "${p.name}" from queue?`)) {
                                if (editingPatientId === p.id) cancelEditPatient();
                                await removePatient(p.id);
                                notify(`Removed "${p.name}" from queue`);
                              }
                            }}
                          >
                            <Trash2 size={16} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        </main>
      )}

      {/* ============================================================ */}
      {/* DOCTOR VIEW: Interactive In-Place Prescription Pad Form */}
      {/* ============================================================ */}
      {role === 'doctor' && (
        <main className="pad-main">
          <div className="pad-container">
            {/* The Prescription Pad (Document Canvas) */}
            <article className={`prescription interactive-pad ${isExporting ? 'is-exporting' : ''}`} id="prescription" style={watermarkStyle}>
              {/* Authentic Clinic Header matching signboard (Image 2) */}
              <AayushHeader
                clinic={clinicInfo}
                doctors={headerDoctors}
                hours={profile.hours || headerDoctors[0]?.hours}
              />

              {/* In-place Editable Patient Information Strip (Value next to Key) */}
              <section className="pad-patient-strip">
                <div className="pad-patient-row">
                  <div className="pad-inline-field name-field">
                    <label htmlFor="pad-patient-name" className="pad-field-key">Name:</label>
                    <input
                      id="pad-patient-name"
                      type="text"
                      className="pad-field-val pad-patient-name-val"
                      placeholder="ENTER PATIENT FULL NAME..."
                      value={patient.name}
                      autoCapitalize="characters"
                      style={{ textTransform: 'uppercase' }}
                      onChange={changePatient('name')}
                      autoComplete="off"
                    />
                  </div>

                  <div className="pad-inline-field age-field">
                    <span className="pad-field-key">Age:</span>
                    <input
                      type="number"
                      min="0"
                      className="pad-field-val pad-age-val no-print"
                      placeholder="—"
                      value={patient.age}
                      onChange={changePatient('age')}
                    />
                    <InlineDropdown
                      value={patient.ageUnit || 'Yrs'}
                      options={AGE_UNIT_OPTIONS}
                      onChange={(val) => setPatient((s) => ({ ...s, ageUnit: val }))}
                      className="pad-age-unit-dropdown no-print"
                    />
                    <span className="print-only pad-age-print">
                      {patient.age ? formatAge(patient.age, patient.ageUnit) : ''}
                    </span>
                  </div>

                  <div className="pad-inline-field date-field">
                    <span className="pad-field-key">Date:</span>
                    <input
                      type="date"
                      className="pad-field-val pad-date-val"
                      value={patient.date}
                      onChange={changePatient('date')}
                    />
                  </div>
                </div>
              </section>

              {/* In-place Editable Vitals Bar (Values next to tags) */}
              <section className="pad-vitals-strip">
                <div className="pad-vitals-list">
                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">Wt:</span>
                    <input
                      type="text"
                      className="pad-vital-input"
                      placeholder="—"
                      value={vitals.weight}
                      onChange={changeVitals('weight')}
                    />
                    <span className="pad-vital-unit">kg</span>
                  </div>
                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">Ht:</span>
                    <input
                      type="text"
                      className="pad-vital-input"
                      placeholder="—"
                      value={vitals.height}
                      onChange={changeVitals('height')}
                    />
                    <span className="pad-vital-unit">cm</span>
                  </div>

                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">Expected Wt:</span>
                    <input type="text" className="pad-vital-input" placeholder="—" value={vitals.expectedWeight} onChange={changeVitals('expectedWeight')} />
                    <span className="pad-vital-unit">kg</span>
                  </div>

                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">BSL:</span>
                    <input type="text" className="pad-vital-input" placeholder="—" value={vitals.bsl} onChange={changeVitals('bsl')} />
                    <span className="pad-vital-unit">mg/dL</span>
                  </div>

                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">BP:</span>
                    <input
                      type="text"
                      className="pad-vital-input bp-input"
                      placeholder="—"
                      value={vitals.bp}
                      onChange={changeVitals('bp')}
                    />
                    <span className="pad-vital-unit">mmHg</span>
                  </div>

                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">Pulse:</span>
                    <input
                      type="text"
                      className="pad-vital-input"
                      placeholder="—"
                      value={vitals.pulse}
                      onChange={changeVitals('pulse')}
                    />
                    <span className="pad-vital-unit">bpm</span>
                  </div>

                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">SpO₂:</span>
                    <input type="text" className="pad-vital-input" placeholder="—" value={vitals.spo2} onChange={changeVitals('spo2')} />
                    <span className="pad-vital-unit">%</span>
                  </div>

                  <div className="pad-vital-item">
                    <span className="pad-vital-tag">Temp:</span>
                    <input
                      type="text"
                      className="pad-vital-input"
                      placeholder="—"
                      value={vitals.temperature}
                      onChange={changeVitals('temperature')}
                    />
                    <span className="pad-vital-unit">°F</span>
                  </div>
                </div>
              </section>

              {/* In-place Editable Medication (Rx) Section */}
              <section className="pad-rx-section">
                <div className="pad-rx-header">
                  <div className="pad-rx-symbol-wrap">
                    <span className="rx-symbol">℞</span>
                    <span className="pad-rx-heading">MEDICATION / PRESCRIPTION</span>
                  </div>
                  <div className="pad-toggles-wrap no-print">
                    <label className="pad-supp-toggle" title="Show or hide the medication table">
                      <input
                        type="checkbox"
                        checked={showMedication}
                        onChange={(e) => setShowMedication(e.target.checked)}
                      />
                      <span className="pad-supp-switch" aria-hidden="true" />
                      <span>Medication</span>
                    </label>
                    <label className="pad-supp-toggle" title="Show or hide the supplements table">
                      <input
                        type="checkbox"
                        checked={showSupplements}
                        onChange={(e) => setShowSupplements(e.target.checked)}
                      />
                      <span className="pad-supp-switch" aria-hidden="true" />
                      <span>Supplements</span>
                    </label>
                  </div>
                </div>

                {showMedication && renderMedTable(rx, setRx, 'Medicine Name', 'Add Medicine Line')}

                {showSupplements && (
                  <div className={`pad-supp-block ${supplements.some((m) => m.name?.trim()) ? '' : 'no-print'}`}>
                    <div className="pad-supp-heading">SUPPLEMENTS</div>
                    {renderMedTable(supplements, setSupplements, 'Supplement Name', 'Add Supplement Line')}
                  </div>
                )}
              </section>

              {/* In-place Editable Clinical Notes & Advice in One Line (Diagnosis removed) */}
              <section className="pad-clinical-strip">
                <div className="pad-note-box">
                  <label className="pad-note-label">
                    <Activity size={13} className="no-print" />
                    <span>CLINICAL NOTES / INVESTIGATIONS</span>
                  </label>
                  <textarea
                    className="pad-textarea"
                    placeholder="Clinical observations, chief complaints, investigations ordered..."
                    rows={2}
                    value={clinical.notes}
                    onChange={changeClinical('notes')}
                  />
                </div>

                <div className="pad-note-box advice-box">
                  <label className="pad-note-label">
                    <ClipboardList size={13} className="no-print" />
                    <span>ADVICE &amp; INSTRUCTIONS</span>
                  </label>
                  <textarea
                    className="pad-textarea advice-input"
                    placeholder="Dietary instructions, rest, precautions, lifestyle advice..."
                    rows={2}
                    value={clinical.advice}
                    onChange={changeClinical('advice')}
                  />
                </div>
              </section>

              {/* In-place Editable Follow-up */}
              <section className="pad-advice-strip">
                <div className="pad-followup-box">
                  <div className="pad-followup-line">
                    <CalendarDays size={14} className="no-print" />
                    <span className="pad-followup-tag">FOLLOW-UP:</span>
                    <input
                      type="text"
                      className="pad-input pad-followup-input"
                      placeholder="e.g. Review after 5 days / on SOS"
                      value={clinical.followup}
                      onChange={changeClinical('followup')}
                    />
                  </div>
                </div>
              </section>

              {/* Authentic Clinic Footer with Services Showcase (Image 1) & Signature */}
              <AayushFooter
                pharmacy={clinicInfo}
                activeDoctorName={profile.doctorName || headerDoctors[0]?.doctorName}
              />
            </article>

            {/* End of Doctor's Pad Action Bar */}
            <div className="pad-end-actions no-print">
              <button
                type="button"
                className="btn btn-dismiss"
                onClick={handleDismissPatient}
                title="Dismiss patient if not present / no-show and advance to next waiting patient"
              >
                <UserX size={16} />
                <span>Dismiss (Patient Not Present)</span>
              </button>

              <div className="pad-end-actions-right">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleDownloadPdf}
                  disabled={pdfBusy}
                >
                  <ArrowDownToLine size={15} />
                  <span>{pdfBusy ? 'Saving PDF…' : 'Save PDF'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDoctorSubmitAndPrint}
                >
                  <Printer size={16} />
                  <span>Submit &amp; Print</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Floating Bottom Bar for Mobile / Smaller Screens */}
      {role && (
        <div className="mobile-bar no-print">
          <button type="button" onClick={() => changeRole(null)} title="Return to Role Selection">
            <ArrowLeftRight size={17} />
            <span>Switch</span>
          </button>
          <button type="button" onClick={() => changeRole('reception')} className={role === 'reception' ? 'active' : ''}>
            <UserPlus size={17} />
            <span>Reception</span>
          </button>
          <button type="button" onClick={() => changeRole('doctor')} className={role === 'doctor' ? 'active' : ''}>
            <Stethoscope size={17} />
            <span>Doctor ({queue.length})</span>
          </button>
          {role === 'doctor' ? (
            <button type="button" onClick={handleDoctorSubmitAndPrint} className="primary-action">
              <Printer size={18} />
              <span>Print &amp; Next</span>
            </button>
          ) : (
            <button type="button" onClick={() => setSettingsModal(true)}>
              <Settings size={17} />
              <span>Settings</span>
            </button>
          )}
        </div>
      )}

      {/* Sliding Waiting Queue Drawer (Doctor Mode) */}
      {showQueueDrawer && (
        <div className="drawer-backdrop" onClick={(e) => e.target === e.currentTarget && setShowQueueDrawer(false)}>
          <div className="queue-drawer">
            <div className="drawer-head">
              <div>
                <h3>Doctor's Patient Queue</h3>
                <small>{queue.length} patients waiting in clinic</small>
              </div>
              <button className="icon-btn" onClick={() => setShowQueueDrawer(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="drawer-list">
              {queue.length === 0 ? (
                <div className="drawer-empty">
                  <UserCheck size={32} />
                  <p>Queue is empty. New patients added at reception will appear here instantly.</p>
                </div>
              ) : (
                queue.map((p, idx) => {
                  const isCurrent = p.id === currentPatientId;
                  return (
                    <div
                      key={p.id}
                      className={`drawer-item ${isCurrent ? 'current' : ''}`}
                      onClick={() => handleSelectQueuePatient(p)}
                    >
                      <div className="drawer-item-left">
                        <span className="drawer-token">#{idx + 1}</span>
                        <div>
                          <strong>{p.name}</strong>
                          <small>{[p.age && formatAge(p.age, p.ageUnit), p.gender, p.mobile].filter(Boolean).join(' · ')}</small>
                          {(p.bp || p.weight) && (
                            <small className="vitals-chip">
                              {p.bp && `BP: ${p.bp}`} {p.weight && `Wt: ${p.weight}kg`}
                            </small>
                          )}
                        </div>
                      </div>
                      {isCurrent ? (
                        <span className="badge-active">In Consultation</span>
                      ) : (
                        <button type="button" className="btn btn-quiet btn-xs">
                          Call Next
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}


      {/* Clinic & Doctor Settings Modal */}
      {settingsModal && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setSettingsModal(false)}>
          <div className="settings-modal">
            <div className="modal-head">
              <div>
                <div className="eyebrow">PERSONALIZE YOUR CLINIC</div>
                <h2>Clinic &amp; Doctor Settings</h2>
                <p>Clinic details are shared across reception and doctor desks.</p>
              </div>
              <button className="icon-btn" aria-label="Close settings" onClick={() => setSettingsModal(false)}>
                <X size={19} />
              </button>
            </div>

            <div className="settings-section">
              <div className="settings-section-title">
                <div>
                  <b>Clinic Information</b>
                  <small>Printed in the prescription header and letterhead</small>
                </div>
              </div>
              <div className="fields cols-2">
                <label className="field span-2">
                  <span>Clinic Name</span>
                  <input
                    type="text"
                    value={clinicInfo.clinic}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, clinic: e.target.value }))}
                    placeholder="e.g. Ayush Clinic"
                  />
                </label>
                <label className="field span-2">
                  <span>Clinic Address</span>
                  <input
                    type="text"
                    value={clinicInfo.address}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, address: e.target.value }))}
                    placeholder="Street, area, city"
                  />
                </label>
                <label className="field">
                  <span>Clinic Phone</span>
                  <input
                    type="tel"
                    value={clinicInfo.phone}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, phone: e.target.value }))}
                    placeholder="+91 99216 67121"
                  />
                </label>
                <label className="field">
                  <span>Second Phone <span className="optional">OPTIONAL</span></span>
                  <input
                    type="tel"
                    value={clinicInfo.altPhone || ''}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, altPhone: e.target.value }))}
                    placeholder="Shown after the clinic phone"
                  />
                </label>
                <label className="field">
                  <span>Clinic Email</span>
                  <input
                    type="email"
                    value={clinicInfo.email}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, email: e.target.value }))}
                    placeholder="clinic@example.com"
                  />
                </label>
                <label className="field span-2">
                  <span>Website</span>
                  <input
                    type="text"
                    value={clinicInfo.website}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, website: e.target.value }))}
                    placeholder="www.yourclinic.com"
                  />
                </label>
              </div>
            </div>


            <div className="settings-section">
              <div className="settings-section-title">
                <div>
                  <b>Letterhead &amp; Branding</b>
                  <small>Logo, watermark and the labels printed in the prescription header</small>
                </div>
              </div>

              <div className="brand-image-grid">
                {[
                  { key: 'logo', title: 'Header Logo', hint: 'Shown in the header between the doctors. Without a logo, the doctors share the header.' },
                  { key: 'watermark', title: 'Watermark', hint: 'Faint image behind the prescription body.' }
                ].map(({ key, title, hint }) => (
                  <div className="brand-image-card" key={key}>
                    <span className="brand-image-title">{title}</span>
                    <div className="brand-image-preview">
                      {clinicInfo[key] ? <img src={clinicInfo[key]} alt={title} /> : <span>No image</span>}
                    </div>
                    <small>{hint}</small>
                    <div className="brand-image-actions">
                      <label className="btn btn-quiet">
                        <Upload size={14} /> {clinicInfo[key] ? 'Change' : 'Upload'}
                        <input type="file" accept="image/*" onChange={uploadBrandImage(key)} hidden />
                      </label>
                      {clinicInfo[key] && (
                        <button type="button" className="btn btn-quiet" onClick={() => setClinicInfo((s) => ({ ...s, [key]: '' }))}>
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="fields cols-2">
                <label className="field">
                  <span>Watermark Strength ({Math.round((clinicInfo.watermarkOpacity ?? 0.09) * 100)}%)</span>
                  <input
                    type="range"
                    min="0.02"
                    max="0.3"
                    step="0.01"
                    value={clinicInfo.watermarkOpacity ?? 0.09}
                    disabled={!clinicInfo.watermark}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, watermarkOpacity: Number(e.target.value) }))}
                  />
                </label>
                <label className="field">
                  <span>Logo Side (when only one doctor)</span>
                  <select
                    value={clinicInfo.singleDoctorLogoSide || 'left'}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, singleDoctorLogoSide: e.target.value }))}
                  >
                    <option value="left">Logo left, doctor right</option>
                    <option value="right">Doctor left, logo right</option>
                  </select>
                </label>
                <label className="field">
                  <span>Phone Label</span>
                  <input
                    type="text"
                    value={clinicInfo.phoneLabel ?? ''}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, phoneLabel: e.target.value }))}
                    placeholder="e.g. Mob. / मो."
                  />
                </label>
                <label className="field">
                  <span>Hours Label</span>
                  <input
                    type="text"
                    value={clinicInfo.hoursLabel ?? ''}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, hoursLabel: e.target.value }))}
                    placeholder="e.g. Timing: / वेळ:"
                  />
                </label>
                <label className="field span-2">
                  <span>Registration Number Label</span>
                  <input
                    type="text"
                    value={clinicInfo.registrationLabel ?? ''}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, registrationLabel: e.target.value }))}
                    placeholder="e.g. Reg. No. / रजि. नं. -"
                  />
                </label>
              </div>
            </div>
            <div className="settings-section">
              <div className="settings-section-title">
                <div>
                  <b>Doctors <span className="count-pill">{doctors.length}</span></b>
                  <small>
                    Up to {MAX_DOCTORS} doctors. The first is printed on the left of the header, the second on the right.
                  </small>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {doctors.length === 2 && (
                    <button
                      type="button"
                      className="btn btn-quiet add-doctor"
                      title="Swap which doctor is printed on the left and right"
                      onClick={() => setDoctors((a) => [a[1], a[0]])}
                    >
                      <ArrowLeftRight size={15} /> Swap sides
                    </button>
                  )}
                  {doctors.length < MAX_DOCTORS && (
                    <button
                      type="button"
                      className="btn btn-quiet add-doctor"
                      onClick={() => {
                        const d = newDoctor();
                        setDoctors((a) => [...a, d]);
                        setDoctorId(d.id);
                      }}
                    >
                      <Plus size={15} /> Add doctor
                    </button>
                  )}
                </div>
              </div>

              <div className="doctor-tabs">
                {doctors.map((d, i) => (
                  <button key={d.id} className={doctorId === d.id ? 'selected' : ''} onClick={() => setDoctorId(d.id)}>
                    {d.doctorName || `Doctor ${i + 1}`}
                  </button>
                ))}
              </div>

              {(() => {
                const d = doctors.find((x) => x.id === doctorId) || doctors[0];
                if (!d) return null;
                const update = (key, value) => setDoctors((list) => list.map((item) => (item.id === d.id ? { ...item, [key]: value } : item)));

                return (
                  <div className="fields cols-2 doctor-fields">
                    <label className="field span-2">
                      <span>Doctor Name</span>
                      <input
                        type="text"
                        value={d.doctorName || ''}
                        onChange={(e) => update('doctorName', e.target.value)}
                        placeholder="e.g. Dr. Nilesh Shankar Kadam"
                      />
                    </label>
                    <label className="field">
                      <span>Qualification</span>
                      <input
                        type="text"
                        value={d.qualification || ''}
                        onChange={(e) => update('qualification', e.target.value)}
                        placeholder="e.g. B.A.M.S., C.C.H."
                      />
                    </label>
                    <label className="field">
                      <span>Specialization</span>
                      <input
                        type="text"
                        value={d.specialization || ''}
                        onChange={(e) => update('specialization', e.target.value)}
                        placeholder="e.g. General Physician"
                      />
                    </label>
                    <label className="field">
                      <span>Medical Registration Number</span>
                      <input
                        type="text"
                        value={d.registration || ''}
                        onChange={(e) => update('registration', e.target.value)}
                        placeholder="e.g. I-46829-A"
                      />
                    </label>
                    <label className="field span-2">
                      <span>Clinic Hours</span>
                      <input
                        type="text"
                        value={d.hours || ''}
                        onChange={(e) => update('hours', e.target.value)}
                        placeholder="e.g. Mon–Sat, 9:30 am–1:30 pm & 5:30–9:30 pm"
                      />
                    </label>
                    <div className="span-2 doctor-remove-row">
                      <span>Currently active doctor profile.</span>
                      {doctors.length > 1 && (
                        <button
                          type="button"
                          className="remove-doctor"
                          onClick={() => {
                            const remaining = doctors.filter((item) => item.id !== d.id);
                            setDoctors(remaining);
                            setDoctorId(remaining[0].id);
                          }}
                        >
                          <Trash2 size={14} /> Remove doctor
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="settings-section">
              <div className="settings-section-title">
                <div>
                  <b>Pharmacy / Footer Details <span className="optional">OPTIONAL</span></b>
                  <small>For medical store information printed at the bottom</small>
                </div>
              </div>
              <div className="fields cols-2">
                <label className="field span-2">
                  <span>Pharmacy Name</span>
                  <input
                    type="text"
                    value={clinicInfo.pharmacy}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, pharmacy: e.target.value }))}
                    placeholder="e.g. Sanjivan Medical & General Stores"
                  />
                </label>
                <label className="field span-2">
                  <span>Store Address</span>
                  <input
                    type="text"
                    value={clinicInfo.pharmacyAddress}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, pharmacyAddress: e.target.value }))}
                    placeholder="Shop number, area, city"
                  />
                </label>
                <label className="field">
                  <span>Store Phone</span>
                  <input
                    type="tel"
                    value={clinicInfo.pharmacyPhone}
                    onChange={(e) => setClinicInfo((s) => ({ ...s, pharmacyPhone: e.target.value }))}
                    placeholder="+91 98604 02691"
                  />
                </label>
              </div>
            </div>

            <div className="modal-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn btn-quiet" onClick={exportSettingsJson} title="Download settings.json">
                  <Download size={15} /> Export JSON
                </button>
                <label className="btn btn-quiet" style={{ cursor: 'pointer', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }} title="Load settings from a JSON file">
                  <Upload size={15} /> Import JSON
                  <input type="file" accept=".json" onChange={importSettingsJson} style={{ display: 'none' }} />
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn btn-quiet" onClick={() => setSettingsModal(false)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary" onClick={saveProfile}>
                  <Check size={16} /> Save settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
