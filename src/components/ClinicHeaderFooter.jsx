import React from 'react';

/**
 * Authentic Aayush Clinic Emblem
 * Cupped caring hands in golden amber holding family silhouettes in deep purple & emerald with medical cross
 */
export function AayushFamilyLogo({ size = 56, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Aayush Clinic Emblem"
    >
      {/* Medical Cross at top */}
      <rect x="46" y="5" width="8" height="24" rx="2" fill="#2A2665" />
      <rect x="38" y="13" width="24" height="8" rx="2" fill="#2A2665" />

      {/* Left Parent Silhouette (Deep Royal Purple) */}
      <circle cx="35" cy="25" r="5.5" fill="#2A2665" />
      <path
        d="M29 46C29 37 33 33 39 33C41 33 44 35 45 37C41 39 39 43 39 48C36 47 32 47 29 46Z"
        fill="#2A2665"
      />

      {/* Right Parent Silhouette (Deep Royal Purple) */}
      <circle cx="65" cy="25" r="5.5" fill="#2A2665" />
      <path
        d="M71 46C71 37 67 33 61 33C59 33 56 35 55 37C59 39 61 43 61 48C64 47 68 47 71 46Z"
        fill="#2A2665"
      />

      {/* Child in Center (Forest Green) */}
      <circle cx="50" cy="37" r="4" fill="#008450" />
      <path
        d="M44 53C44 46 47 43 50 43C53 43 56 46 56 53C53 53 47 53 44 53Z"
        fill="#008450"
      />
      <path
        d="M41 46L50 50L59 46"
        stroke="#008450"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Caring Hands Cupping Family (Warm Golden Amber) */}
      {/* Left Hand */}
      <path
        d="M16 57C22 66 33 78 49 80C36 76 25 67 20 59L16 57Z"
        fill="#F59E0B"
      />
      <path
        d="M17 56C23 64 35 75 51 76C39 72 27 63 21 55C18 50 21 45 25 47C31 51 39 59 47 65C43 64 33 55 27 49C24 46 27 42 31 43C37 47 43 53 49 59C45 58 37 49 32 44C29 41 32 38 36 39C43 43 49 49 55 56C47 59 37 65 31 72C23 67 18 61 17 56Z"
        fill="#F59E0B"
      />
      {/* Right Hand */}
      <path
        d="M84 57C78 66 67 78 51 80C64 76 75 67 80 59L84 57Z"
        fill="#F59E0B"
      />
      <path
        d="M83 56C77 64 65 75 49 76C61 72 73 63 79 55C82 50 79 45 75 47C69 51 61 59 53 65C57 64 67 55 73 49C76 46 73 42 69 43C63 47 57 53 51 59C55 58 63 49 68 44C71 41 68 38 64 39C57 43 51 49 45 56C53 59 63 65 69 72C77 67 82 61 83 56Z"
        fill="#F59E0B"
      />

      {/* Ayurvedic Green Leaf accent springing right */}
      <path
        d="M71 37C78 28 88 30 90 32C90 40 82 45 75 43L71 37Z"
        fill="#008450"
      />
      <path
        d="M73 39C79 34 85 34 88 34"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Circular Stethoscope Emblem for Dr. Nilesh */
export function DoctorStethoscopeIcon({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="18.5" fill="#EEF2FF" stroke="#2A2665" strokeWidth="2" />
      <path
        d="M14 11V16C14 19.3137 16.6863 22 20 22C23.3137 22 26 19.3137 26 16V11M14 11H12M26 11H28M20 22V26C20 28.2091 21.7909 30 24 30H25M25 30C25 31.6569 26.3431 33 28 33C29.6569 33 31 31.6569 31 30C31 28.3431 29.6569 27 28 27C26.3431 27 25 28.3431 25 30Z"
        stroke="#2A2665"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Circular Mortar-Pestle & Herb Emblem for Dr. Smita */
export function DoctorAyurvedaIcon({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="18.5" fill="#ECFDF5" stroke="#008450" strokeWidth="2" />
      <path
        d="M12 21C12 26.5 15.5 30 20 30C24.5 30 28 26.5 28 21H12Z"
        fill="#008450"
      />
      <path d="M10 20H30V22H10V20Z" fill="#008450" />
      <path
        d="M24 10L17 21"
        stroke="#2A2665"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M20 12C20 8 25 8 26 10C26 14 22 14 20 12Z"
        fill="#10B981"
      />
    </svg>
  );
}

/** Decorative Green Leaf */
export function LeafIcon({ size = 16, color = '#008450' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      <path d="M17 8C8 10 5 16 5 21C10 21 16 18 18 9C19 4 19 3 19 3C19 3 18 4 17 8Z" />
      <path d="M5 21L13 13" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Full-width ECG Heartbeat Waveform */
export function EcgHeartbeatLine({ color = '#2A2665', height = 12 }) {
  return (
    <svg width="100%" height={height} viewBox="0 0 320 20" fill="none" preserveAspectRatio="none">
      <path
        d="M0 10H100L108 3L116 17L124 7L132 13L140 10H180L188 3L196 17L204 7L212 13L220 10H320"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Authentic Doctor Caduceus Emblem (as previously used in watermark and medallion)
 */
export function CaduceusLogo({ size = 42, className = '', color = 'currentColor' }) {
  const height = Math.round((size * 356) / 299);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={height}
      viewBox="0 0 299 356"
      fill={color}
      className={className}
      aria-hidden="true"
    >
      <path d="M143.68 350.424c-.97-1.124-1.459-4.528-1.583-11.02l-.178-9.393-4.034-1.739c-8.964-3.866-12.689-9.813-12.894-20.582-.108-5.657.291-7.443 2.373-10.636 2.677-4.105 2.679-4.094-2.084-9.124-6.595-6.965-8.469-24.169-3.26-29.93 1.091-1.206 1.975-2.648 1.965-3.204-.011-.556-2.142-3.637-4.736-6.847-8.054-9.967-9.06-12.48-9.304-23.252-.197-8.675.025-9.935 2.569-14.551 1.531-2.78 4.071-6.473 5.643-8.207l2.858-3.152-3.746-4.315c-2.061-2.373-4.952-6.775-6.425-9.782-2.37-4.841-2.709-6.784-2.957-16.964-.243-9.97.015-12.184 1.944-16.672 1.224-2.847 3.518-6.463 5.098-8.036 2.785-2.772 3.751-5.503 1.934-5.468-.489.009-3.414-2.375-6.501-5.299-8.562-8.112-13.178-22.332-9.905-30.512l1.458-3.645-3.764-2.939c-3.693-2.883-5.757-5.984-8.832-13.275l-1.542-3.654-5.037 1.717c-4.827 1.645-5.261 1.633-10.337-.289-3.32-1.258-7.403-1.944-10.935-1.838-3.963.119-7.083-.497-10.507-2.074-2.678-1.235-6.871-2.324-9.316-2.422-2.979-.118-6.314-1.276-10.103-3.505-4.038-2.376-6.873-3.319-9.907-3.295-4.802.039-12.681-3.61-16.857-7.806l-2.653-2.665 5.536-1.35c6.745-1.645 24.595-11.006 36.638-19.215 4.887-3.331 15.106-10.322 22.708-15.536C83.968 8.316 85.249 7.627 93.041 5.94c18.041-3.907 32.475 4.14 35.088 19.563 1.008 5.944-.566 11.199-4.839 16.16-1.808 2.099-3.28 4.225-3.27 4.724.009.5 1.477 2.09 3.262 3.535 2.623 2.124 3.912 2.506 6.72 1.995 5.265-.957 6.058-2.385 5.986-10.777-.048-5.656-.586-8.483-2.215-11.633-4.459-8.626-2.175-17.946 5.416-22.101 10.278-5.626 21.579-.425 23.033 10.601.407 3.085-.101 5.641-1.982 9.968-2.223 5.114-2.475 6.878-2.076 14.542l.455 8.723 4.703.213c4.324.196 10.766-2.017 10.734-3.689-.007-.346-1.095-2.001-2.419-3.679-5.905-7.481-6.634-19.79-1.631-27.554 6.208-9.635 14.774-12.904 27.54-10.511 11.72 2.197 16.667 5.026 45.394 25.961 6.877 5.011 18.416 12.357 25.643 16.323 12.505 6.862 13.393 7.187 18.381 6.721 4.82-.451 5.245-.317 5.283 1.662.056 2.934-6.167 10.265-10.827 12.755-2.098 1.121-5.578 2.072-7.733 2.113-2.155.041-6.455 1.295-9.555 2.786-4.588 2.207-6.475 2.602-10.149 2.122-3.202-.418-5.145-.158-6.69.897-2.473 1.689-8.558 3.01-16.596 3.602-16.544 1.219-22.092 1.791-22.985 2.366-.546.352-1.594 2.16-2.329 4.019-1.483 3.749-5.463 8.369-9.608 11.153-2.495 1.675-2.706 2.342-2.595 8.179.17 8.934-2.96 15.866-11.137 24.665l-6.516 7.011 4.217 4.847c6.277 7.214 8.314 12.196 8.503 20.802.296 13.435-2.865 21.068-12.139 29.305l-4.665 4.144 3.133 3.226c7.411 7.63 8.071 9.248 8.214 20.132.161 12.299-1.395 16.007-9.965 23.752-5.489 4.961-7.362 8.083-4.819 8.035.58-.011 2.253 2.545 3.717 5.68 4.617 9.886 2.796 20.291-5.201 29.733-2.097 2.476-3.808 4.75-3.802 5.054.005.303 1.166 2.188 2.58 4.188 2.08 2.942 2.593 4.857 2.691 10.044.215 11.274-6.64 20.441-15.411 20.608l-2.898.055-.468 11.221c-.429 10.3-1.094 12.739-3.504 12.844-.344.015-1.258-.705-2.03-1.601z" />
    </svg>
  );
}

/**
 * Authentic Aayush Clinic Header Component (matching Image 2)
 */
export function AayushHeader({ clinic, dr1, dr2, hours }) {
  const d1 = dr1 || {
    doctorName: 'डॉ. निलेश शंकर कदम',
    qualification: 'B.A.M.S. C.C.H.',
    registration: 'I-46829-A'
  };

  const d2 = dr2 || {
    doctorName: 'डॉ. स्मिता निलेश कदम',
    qualification: 'B.A.M.S.',
    registration: 'I-55585-A'
  };

  return (
    <header className="aayush-header">
      <div className="aayush-header-top">
        {/* Left: Doctor 1 - Dr. Nilesh Shankar Kadam */}
        <div className="aayush-doctor-col aayush-doctor-left">
          <div className="doctor-badge-icon">
            <DoctorStethoscopeIcon size={34} />
          </div>
          <h3 className="doctor-name">{d1.doctorName}</h3>
          <div className="doctor-sep-dots">
            <span>•</span>
            <span>•</span>
            <span>•</span>
          </div>
          <div className="doctor-qual">{d1.qualification}</div>
          <div className="doctor-sep-dots">
            <span>•</span>
            <span>•</span>
            <span>•</span>
          </div>
          <div className="doctor-reg">
            {d1.registration?.startsWith('रजि.') ? d1.registration : `रजि. नं. - ${d1.registration}`}
          </div>
        </div>

        {/* Center: Official Clinic Logo Banner */}
        <div className="aayush-brand-block aayush-brand-center">
          <img
            src="/aayush-clinic-logo.png"
            alt="AAYUSH CLINIC - आयुष क्लिनिक"
            className="aayush-brand-logo-img"
          />
        </div>

        {/* Right: Doctor 2 - Dr. Smita Nilesh Kadam */}
        <div className="aayush-doctor-col aayush-doctor-right">
          <div className="doctor-badge-icon">
            <DoctorAyurvedaIcon size={34} />
          </div>
          <h3 className="doctor-name">{d2.doctorName}</h3>
          <div className="doctor-sep-dots">
            <span>•</span>
            <span>•</span>
            <span>•</span>
          </div>
          <div className="doctor-qual">{d2.qualification}</div>
          <div className="doctor-sep-dots">
            <span>•</span>
            <span>•</span>
            <span>•</span>
          </div>
          <div className="doctor-reg">
            {d2.registration?.startsWith('रजि.') ? d2.registration : `रजि. नं. - ${d2.registration}`}
          </div>
        </div>
      </div>

      {/* Clinic Contact & Hours Sub-Strip */}
      <div className="aayush-header-strip">
        <span className="strip-address">
          {clinic?.address || 'हरपळे बिल्डिंग, माळवाडी रोड शेजारी, आहाळवाडी, पुणे'}
        </span>
        <span className="strip-sep">|</span>
        <span className="strip-phone">
          मो. {clinic?.phone || '9921667121'} {clinic?.pharmacyPhone && clinic.pharmacyPhone !== '9860402691' ? `/ ${clinic.pharmacyPhone}` : ''}
        </span>
        <span className="strip-sep">|</span>
        <span className="strip-hours">
          वेळ: {hours || 'स. 9:30 ते दु. 1:30 आणि सायं. 5:30 ते रा. 9:30'}
        </span>
      </div>
    </header>
  );
}

/**
 * Authentic Aayush Clinic Footer with Services Showcase (matching Image 1)
 */
export function AayushFooter() {
  return (
    <footer className="aayush-footer">
      {/* Services Showcase Box (Image 1) */}
      <div className="aayush-services-board">
        {/* Header Pills */}
        <div className="services-board-header">
          <div className="services-pill pill-green">
            <LeafIcon size={13} color="#FFFFFF" />
            <span>SERVICES OFFERED &nbsp;|&nbsp; उपलब्ध सेवा</span>
            <LeafIcon size={13} color="#FFFFFF" />
          </div>

          <div className="services-pill pill-purple">
            <LeafIcon size={13} color="#FFFFFF" />
            <span>ADDITIONAL SERVICES &nbsp;|&nbsp; इतर सेवा</span>
            <LeafIcon size={13} color="#FFFFFF" />
          </div>
        </div>

        {/* 2-Column Services Content */}
        <div className="services-board-grid">
          {/* Column 1: Core Services */}
          <div className="services-col col-left">
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">Ozone Therapy</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">ओझोन थेरपी</span>
            </div>
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">Chelation Therapy</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">चिलेशन थेरपी</span>
            </div>
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">Obesity Reversal</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">लठ्ठपणा नियंत्रण व निवारण</span>
            </div>
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">Diabetes Reversal</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">मधुमेह नियंत्रण व निवारण</span>
            </div>
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">Hypertension Reversal</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">उच्च रक्तदाब नियंत्रण व निवारण</span>
            </div>
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">Thyroid Reversal</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">थायरॉईड नियंत्रण व निवारण</span>
            </div>
            <div className="service-row">
              <span className="svc-check">✔</span>
              <span className="svc-en">PCOS Reversal</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">पीसीओएस नियंत्रण व निवारण</span>
            </div>
          </div>

          {/* Column 2: Additional Services */}
          <div className="services-col col-right">
            <div className="service-row">
              <span className="svc-check purple-check">✔</span>
              <span className="svc-en">Health Scan</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">आरोग्य तपासणी</span>
            </div>
            <div className="service-row">
              <span className="svc-check purple-check">✔</span>
              <span className="svc-en">Health Guidance</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">आरोग्य मार्गदर्शन</span>
            </div>
            <div className="service-row">
              <span className="svc-check purple-check">✔</span>
              <span className="svc-en">Food Consultation</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">आहार मार्गदर्शन</span>
            </div>
            <div className="service-row">
              <span className="svc-check purple-check">✔</span>
              <span className="svc-en">Wellness Consultation</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">वेलनेस सल्ला</span>
            </div>
            <div className="service-row lifestyle-service-row">
              <span className="svc-check purple-check">✔</span>
              <span className="svc-en">Lifestyle Disease Management</span>
              <span className="svc-sep">|</span>
              <span className="svc-mr">जीवनशैलीजन्य आजार व्यवस्थापन</span>
            </div>
          </div>
        </div>

        {/* Bottom Tagline Bar with Pulse Wave */}
        <div className="services-board-bottom">
          <div className="bottom-tagline-text">
            <span>प्रतिबंध • निदान • उपचार • निरोगी जीवनशैली</span>
            <span className="tagline-sep">|</span>
            <span>Prevention • Diagnosis • Treatment • Healthy Lifestyle</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
