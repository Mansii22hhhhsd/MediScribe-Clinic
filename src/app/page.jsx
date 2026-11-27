'use client';
import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';

const BODY_REGIONS = [
  { id: 'Head & Neck', icon: '🧠', desc: 'Headache, dizziness, vision, throat, sinuses' },
  { id: 'Chest & Heart', icon: '🫀', desc: 'Chest tightness, palpitations, cough, breathing' },
  { id: 'Abdomen & Gastro', icon: '🩺', desc: 'Stomach ache, nausea, cramps, digestion' },
  { id: 'Musculoskeletal', icon: '🦵', desc: 'Joint pain, numbness, swelling, muscle soreness' },
  { id: 'Dermatological', icon: '🔬', desc: 'Rashes, lesions, itching, skin flare-ups' },
  { id: 'Systemic / General', icon: '⚡', desc: 'Fever, fatigue, generalized weakness, chills' }
];

// Helper to reliably convert string or array into valid markdown string
function toMarkdown(val) {
  if (!val) return '';
  if (Array.isArray(val)) {
    return val.map(item => `* ${item}`).join('\n\n');
  }
  return String(val);
}

export default function Home() {
  const [step, setStep] = useState(1);
  const [patientInfo, setPatientInfo] = useState({ name: '', age: '', gender: 'Unspecified', bloodGroup: 'Unspecified', height: '', weight: '', history: '' });
  const [symptoms, setSymptoms] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('Systemic / General');

  // Follow-up Interactive Questions
  const [followUpAnswers, setFollowUpAnswers] = useState({});
  const [isAnsweringFollowUp, setIsAnsweringFollowUp] = useState(false);

  // Speech-to-Text state (step 1 & step 2)
  const [isListeningHistory, setIsListeningHistory] = useState(false);
  const [isListeningSymptoms, setIsListeningSymptoms] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef(null);
  const activeListeningTarget = useRef(null);

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        setSpeechSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          if (activeListeningTarget.current === 'history') {
            setPatientInfo(prev => ({
              ...prev,
              history: prev.history ? `${prev.history} ${transcript}` : transcript
            }));
          } else if (activeListeningTarget.current === 'symptoms') {
            setSymptoms(prev => prev ? `${prev} ${transcript}` : transcript);
          }
          setIsListeningHistory(false);
          setIsListeningSymptoms(false);
        };

        recognition.onerror = () => {
          setIsListeningHistory(false);
          setIsListeningSymptoms(false);
        };
        recognition.onend = () => {
          setIsListeningHistory(false);
          setIsListeningSymptoms(false);
        };
        recognitionRef.current = recognition;
      }
    }
  }, []);

  const toggleVoiceRecording = (target) => {
    if (!recognitionRef.current) return;

    if ((target === 'history' && isListeningHistory) || (target === 'symptoms' && isListeningSymptoms)) {
      recognitionRef.current.stop();
      setIsListeningHistory(false);
      setIsListeningSymptoms(false);
      activeListeningTarget.current = null;
    } else {
      activeListeningTarget.current = target;
      if (target === 'history') {
        setIsListeningHistory(true);
        setIsListeningSymptoms(false);
      } else {
        setIsListeningSymptoms(true);
        setIsListeningHistory(false);
      }
      try {
        recognitionRef.current.start();
      } catch (err) {
        // Recognition might already be running
      }
    }
  };

  const handlePatientSubmit = (e) => {
    e.preventDefault();
    if (patientInfo.name.trim() && patientInfo.age) {
      setStep(2);
    }
  };

  const performAnalysis = async (answers = {}) => {
    setLoading(true);
    setError(null);
    setStep(3);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms,
          patientInfo,
          selectedRegion,
          followUpAnswers: answers
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze clinical presentation');

      setResults({ ...data, originalSymptoms: symptoms });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setIsAnsweringFollowUp(false);
    }
  };

  const handleSymptomSubmit = async (e) => {
    e.preventDefault();
    if (!symptoms.trim()) return;
    await performAnalysis(followUpAnswers);
  };

  const handleFollowUpAnswer = (q, answer) => {
    const updated = { ...followUpAnswers, [q]: answer };
    setFollowUpAnswers(updated);
  };

  const submitRefinedAnalysis = async () => {
    setIsAnsweringFollowUp(true);
    await performAnalysis(followUpAnswers);
  };

  const resetFlow = () => {
    setStep(1);
    setSymptoms('');
    setResults(null);
    setError(null);
    setSelectedRegion('Systemic / General');
    setFollowUpAnswers({});
    setPatientInfo({ name: '', age: '', gender: 'Unspecified', bloodGroup: 'Unspecified', height: '', weight: '', history: '' });
  };

  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handlePdfExport = async () => {
    try {
      setIsExportingPdf(true);
      const html2pdf = (await import('html2pdf.js')).default;
      const element = document.getElementById('medical-report-container');
      if (!element) return;

      const opt = {
        margin:       [0.3, 0.3, 0.3, 0.3],
        filename:     `MediScribe_Clinical_Report_${(patientInfo.name || 'Patient').trim().replace(/\s+/g, '_')}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: '#0F172A'
        },
        jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
      };

      await html2pdf().set(opt).from(element).save();
    } catch (pdfErr) {
      console.error('PDF export failed:', pdfErr);
      // Fallback: browser print dialog
      window.print();
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <>
      <header className="top-nav">
        <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem'}}>
          <div className="logo" style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
            <span style={{color: '#8B5CF6'}}>✚</span> MediScribe
          </div>
        </div>
      </header>

      <main className="main-container">

        {/* STEP 1: PATIENT PROFILE */}
        {step === 1 && (
          <div className="glass-card step-animated">
            <h1 className="title">Patient Intake Profile</h1>
            <p className="subtitle">Please enter primary demographic and physiological details to calibrate clinical risk assessment.</p>

            <form onSubmit={handlePatientSubmit}>
              <div className="form-group">
                <label>Full Patient Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="E.g., Jane Doe"
                  value={patientInfo.name}
                  onChange={e => setPatientInfo({...patientInfo, name: e.target.value})}
                  required
                />
              </div>

              <div style={{display: 'flex', gap: '1rem', width: '100%'}}>
                <div className="form-group" style={{flex: 1}}>
                  <label>Age (Years) *</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="35"
                    value={patientInfo.age}
                    onChange={e => setPatientInfo({...patientInfo, age: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group" style={{flex: 1}}>
                  <label>Biological Gender</label>
                  <select
                    className="form-input"
                    value={patientInfo.gender}
                    onChange={e => setPatientInfo({...patientInfo, gender: e.target.value})}
                  >
                    <option value="Unspecified">Unspecified</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div style={{display: 'flex', gap: '1rem', width: '100%'}}>
                <div className="form-group" style={{flex: 1}}>
                  <label>Blood Type</label>
                  <select
                    className="form-input"
                    value={patientInfo.bloodGroup}
                    onChange={e => setPatientInfo({...patientInfo, bloodGroup: e.target.value})}
                  >
                    <option value="Unspecified">Select...</option>
                    <option value="A+">A+</option><option value="A-">A-</option>
                    <option value="B+">B+</option><option value="B-">B-</option>
                    <option value="AB+">AB+</option><option value="AB-">AB-</option>
                    <option value="O+">O+</option><option value="O-">O-</option>
                  </select>
                </div>
                <div className="form-group" style={{flex: 1}}>
                  <label>Height (cm)</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="175"
                    value={patientInfo.height}
                    onChange={e => setPatientInfo({...patientInfo, height: e.target.value})}
                  />
                </div>
                <div className="form-group" style={{flex: 1}}>
                  <label>Weight (kg)</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="70"
                    value={patientInfo.weight}
                    onChange={e => setPatientInfo({...patientInfo, weight: e.target.value})}
                  />
                </div>
              </div>

              {/* Step 1 Voice Dictation Feature */}
              <div className="form-group">
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem'}}>
                  <label style={{margin: 0}}>Medical History &amp; Chronic Conditions (Optional)</label>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => toggleVoiceRecording('history')}
                      style={{
                        background: isListeningHistory ? '#EF4444' : 'rgba(139, 92, 246, 0.15)',
                        border: isListeningHistory ? '1px solid #EF4444' : '1px solid rgba(139, 92, 246, 0.4)',
                        color: isListeningHistory ? '#fff' : '#C4B5FD',
                        borderRadius: '20px',
                        padding: '0.25rem 0.75rem',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <span>{isListeningHistory ? '⏹️ Recording...' : '🎙️ Speak History'}</span>
                    </button>
                  )}
                </div>
                <textarea
                  className="form-input"
                  placeholder="Diabetes, hypertension, asthma, drug allergies, active prescriptions or recent surgeries..."
                  value={patientInfo.history}
                  onChange={e => setPatientInfo({...patientInfo, history: e.target.value})}
                  style={{minHeight: '85px'}}
                />
              </div>

              <button type="submit" className="btn-primary" disabled={!patientInfo.name.trim() || !patientInfo.age}>
                Proceed to Symptom Assessment →
              </button>
            </form>
          </div>
        )}

        {/* STEP 2: ANATOMICAL SELECTION + SYMPTOM INPUT */}
        {step === 2 && (
          <div className="glass-card step-animated" style={{maxWidth: '850px'}}>
            <h1 className="title">Symptom Assessment</h1>
            <p className="subtitle">Select the primary anatomical focus and describe active complaints with duration, onset, and severity.</p>

            <form onSubmit={handleSymptomSubmit}>
              <div className="form-group">
                <label style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <span>1. Primary Anatomical Region</span>
                  <span style={{color: '#A78BFA', fontSize: '0.85rem', fontWeight: 600}}>Selected: {selectedRegion}</span>
                </label>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.75rem', marginTop: '0.5rem'}}>
                  {BODY_REGIONS.map((region) => {
                    const isSelected = selectedRegion === region.id;
                    return (
                      <div
                        key={region.id}
                        onClick={() => setSelectedRegion(region.id)}
                        style={{
                          background: isSelected ? 'rgba(139, 92, 246, 0.22)' : 'rgba(255, 255, 255, 0.03)',
                          border: isSelected ? '1.5px solid #8B5CF6' : '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: '12px',
                          padding: '0.85rem 1rem',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem'
                        }}
                      >
                        <span style={{fontSize: '1.5rem'}}>{region.icon}</span>
                        <div>
                          <div style={{fontWeight: 600, color: isSelected ? '#fff' : '#E2E8F0', fontSize: '0.92rem'}}>{region.id}</div>
                          <div style={{fontSize: '0.75rem', color: '#94A3B8'}}>{region.desc}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2 Voice Dictation Feature */}
              <div className="form-group" style={{marginTop: '1.5rem'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem'}}>
                  <label style={{margin: 0}}>2. Chief Complaints &amp; Symptom Narrative</label>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => toggleVoiceRecording('symptoms')}
                      style={{
                        background: isListeningSymptoms ? '#EF4444' : 'rgba(139, 92, 246, 0.15)',
                        border: isListeningSymptoms ? '1px solid #EF4444' : '1px solid rgba(139, 92, 246, 0.4)',
                        color: isListeningSymptoms ? '#fff' : '#C4B5FD',
                        borderRadius: '20px',
                        padding: '0.3rem 0.85rem',
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <span>{isListeningSymptoms ? '⏹️ Recording...' : '🎙️ Dictate Symptoms'}</span>
                    </button>
                  )}
                </div>

                <textarea
                  className="form-input"
                  placeholder="Describe what you are experiencing (e.g., sharp retrosternal chest pain radiating to left shoulder since this morning, accompanied by mild dyspnea and dizziness)."
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  style={{minHeight: '120px'}}
                />
              </div>

              <div className="action-buttons">
                <button type="button" className="btn-secondary" onClick={() => setStep(1)}>
                  ← Edit Profile
                </button>
                <button type="submit" className="btn-primary" style={{marginTop: 0}} disabled={!symptoms.trim()}>
                  Generate Clinical Assessment ✦
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 3: LOADING + CLINICAL RESULTS */}
        {step === 3 && (
          <div className="step-results">
            {loading ? (
              <div className="glass-card loader-wrapper">
                 <div className="ver-spinner"></div>
                 <h2 style={{color: '#F8FAFC', fontSize: '1.4rem'}}>
                   {isAnsweringFollowUp ? 'Recalibrating Clinical Report...' : 'Synthesizing Clinical Report...'}
                 </h2>
                 <p style={{color: '#A1A1AA', fontSize: '1.05rem'}}>
                   Synthesizing clinical report for {patientInfo.name || 'the patient'}...
                 </p>
              </div>
            ) : (
              <>
                <div className="patient-profile-card">
                   <div className="profile-info">
                      <h2>{patientInfo.name}</h2>
                      <p>Age {patientInfo.age} &nbsp;&bull;&nbsp; {patientInfo.gender} &nbsp;&bull;&nbsp; Focus: {selectedRegion} &nbsp;&bull;&nbsp; Record #{Math.random().toString().slice(2, 8)}</p>
                   </div>
                   <div className="action-buttons" style={{marginTop: 0}}>
                      <button className="btn-secondary" onClick={() => { setResults(null); setError(null); setStep(2); }}>← Refine Symptoms</button>
                      <button className="btn-secondary" onClick={resetFlow} style={{background: 'rgba(255,255,255,0.05)'}}>⟳ New Consultation</button>
                   </div>
                </div>

                <div id="medical-report-container" style={{padding: '1rem', width: '100%'}}>

                  {/* Triage Severity Level Banner */}
                  {results?.triage && (
                    <div
                      style={{
                        background: `${results.triage.color}15`,
                        border: `1.5px solid ${results.triage.color}`,
                        borderRadius: '16px',
                        padding: '1.25rem 1.75rem',
                        marginBottom: '1.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '1rem'
                      }}
                    >
                      <div style={{display: 'flex', alignItems: 'center', gap: '1rem'}}>
                        <div
                          style={{
                            background: results.triage.color,
                            color: '#fff',
                            fontWeight: 800,
                            fontSize: '0.85rem',
                            padding: '0.4rem 0.85rem',
                            borderRadius: '8px',
                            letterSpacing: '0.5px'
                          }}
                        >
                          {results.triage.level}
                        </div>
                        <div>
                          <div style={{fontWeight: 700, fontSize: '1.15rem', color: '#fff'}}>{results.triage.label}</div>
                          <div style={{color: '#CBD5E1', fontSize: '0.9rem', marginTop: '0.2rem'}}>{results.triage.action}</div>
                        </div>
                      </div>

                      {results?.specialist && (
                        <a
                          href={`https://www.google.com/maps/search/${results.specialist.searchQuery}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: 'rgba(255, 255, 255, 0.1)',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                            color: '#fff',
                            padding: '0.6rem 1.1rem',
                            borderRadius: '10px',
                            textDecoration: 'none',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem'
                          }}
                        >
                          <span>📍</span> Locate {results.specialist.type} Near Me ↗
                        </a>
                      )}
                    </div>
                  )}

                  {/* Red Flag Alerts */}
                  {(results?.urgent?.length > 0 || results?.warnings?.length > 0 || results?.outputIssues?.length > 0) && (
                    <div style={{width: '100%', marginBottom: '1rem'}}>
                      {results.urgent?.length > 0 && (
                        <div className="box" style={{borderColor: '#EF4444', marginBottom: '0.75rem'}}>
                          <h3 style={{color: '#EF4444'}}><span className="icon">🚨</span> High-Risk Clinical Indicators</h3>
                          <p>Your description indicates: <strong>{results.urgent.join(', ')}</strong>. These symptoms warrant immediate professional emergency evaluation. Do not delay emergency consultation.</p>
                        </div>
                      )}
                      {results.warnings?.length > 0 && (
                        <div className="box" style={{borderColor: '#F59E0B', marginBottom: '0.75rem'}}>
                          <h3 style={{color: '#F59E0B'}}><span className="icon">❓</span> Additional Clinical Details Recommended</h3>
                          <p>For enhanced diagnostic precision, please specify: {results.warnings.join(', ')}.</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Follow-up Interactive Clarifications */}
                  {results?.followUpQuestions?.length > 0 && (
                    <div
                      className="box"
                      style={{
                        borderColor: '#8B5CF6',
                        background: 'rgba(139, 92, 246, 0.08)',
                        marginBottom: '1.5rem',
                        gridColumn: '1 / -1'
                      }}
                    >
                      <h3 style={{color: '#A78BFA'}}><span className="icon">🩺</span> Differential Follow-up Questions</h3>
                      <p style={{fontSize: '0.9rem', color: '#CBD5E1', marginBottom: '1rem'}}>
                        Clinicians ask the following questions to distinguish between competing conditions. Providing answers refines the clinical assessment:
                      </p>

                      <div style={{display: 'flex', flexDirection: 'column', gap: '0.75rem'}}>
                        {results.followUpQuestions.map((q, idx) => (
                          <div key={idx} style={{background: 'rgba(255, 255, 255, 0.04)', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.08)'}}>
                            <div style={{fontSize: '0.9rem', fontWeight: 600, color: '#F1F5F9', marginBottom: '0.4rem'}}>
                              Q{idx + 1}: {q}
                            </div>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Type your response here..."
                              value={followUpAnswers[q] || ''}
                              onChange={(e) => handleFollowUpAnswer(q, e.target.value)}
                              style={{padding: '0.5rem 0.75rem', fontSize: '0.88rem'}}
                            />
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={submitRefinedAnalysis}
                        className="btn-primary"
                        style={{marginTop: '1rem', width: 'auto', padding: '0.65rem 1.5rem', fontSize: '0.9rem'}}
                      >
                        ⚡ Re-evaluate Clinical Differential
                      </button>
                    </div>
                  )}

                  <div className="results-grid">
                    {error ? (
                      <div className="box" style={{borderColor: '#EF4444', gridColumn: '1 / -1'}}>
                        <h3 style={{color: '#EF4444'}}><span className="icon">⚠️</span> Diagnostic System Error</h3>
                        <p>{error}</p>
                      </div>
                    ) : (
                      <>
                        {/* 1. PATIENT PRESENTATION */}
                        <div className="box diagnosis">
                          <h3><span className="icon">🧾</span> 1. Patient Presentation</h3>
                          <div className="markdown-content">
                            <ReactMarkdown>{toMarkdown(results?.summary)}</ReactMarkdown>
                          </div>
                        </div>

                        {/* 2. POSSIBLE CONDITIONS */}
                        <div className="box diagnosis">
                          <h3><span className="icon">🩺</span> 2. Differential Diagnoses</h3>
                          <div className="markdown-content">
                            <ReactMarkdown>{toMarkdown(results?.conditions)}</ReactMarkdown>
                          </div>
                        </div>

                        {/* 3. SUPPORTING CLINICAL FACTORS */}
                        <div className="box diagnosis">
                          <h3><span className="icon">🔎</span> 3. Supporting Clinical Factors</h3>
                          <div className="markdown-content">
                            <ReactMarkdown>{toMarkdown(results?.factors)}</ReactMarkdown>
                          </div>
                        </div>

                        {/* 4. OTC OPTIONS */}
                        <div className="box prescription">
                          <h3><span className="icon">💊</span> 4. Supportive &amp; OTC Measures</h3>
                          <div className="markdown-content">
                            <ReactMarkdown>{toMarkdown(results?.prescription)}</ReactMarkdown>
                          </div>
                        </div>

                        {/* 5. RECOMMENDATIONS */}
                        <div className="box advice">
                          <h3><span className="icon">🛡️</span> 5. Clinical Safety &amp; Next Steps</h3>
                          <div className="markdown-content">
                            <ReactMarkdown>{toMarkdown(results?.advice)}</ReactMarkdown>
                          </div>
                        </div>

                        {/* Specialist Referral Card */}
                        {results?.specialist && (
                          <div className="box" style={{borderColor: '#06B6D4'}}>
                            <h3 style={{color: '#06B6D4'}}><span className="icon">👨‍⚕️</span> Recommended Specialist</h3>
                            <div style={{fontSize: '1.15rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem'}}>
                              {results.specialist.type}
                            </div>
                            <p style={{fontSize: '0.9rem', color: '#CBD5E1', marginBottom: '1rem'}}>
                              {results.specialist.reason}
                            </p>
                            <a
                              href={`https://www.google.com/maps/search/${results.specialist.searchQuery}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                color: '#06B6D4',
                                fontWeight: 600,
                                textDecoration: 'none',
                                fontSize: '0.9rem'
                              }}
                            >
                              📍 Search {results.specialist.type}s on Google Maps ↗
                            </a>
                          </div>
                        )}

                        {/* EVIDENCE RETRIEVED (Clinical Guidelines & Grounding) */}
                        <div className="box" style={{gridColumn: '1 / -1'}}>
                          <h3><span className="icon">📚</span> Evidence-Based Clinical Guidelines</h3>
                          {results?.sources?.length > 0 ? (
                            results.sources.map((s, i) => (
                              <p key={i} style={{marginBottom: '0.75rem', fontSize: '0.92rem', lineHeight: '1.5'}}>
                                <strong style={{color: '#A78BFA'}}>[{i + 1}] {s.title}</strong>: {s.snippet}{' '}
                                <a href={s.url} target="_blank" rel="noopener noreferrer" style={{color: '#06B6D4', marginLeft: '0.3rem'}}>
                                  clinical source ↗
                                </a>
                              </p>
                            ))
                          ) : (
                            <p style={{color: '#94A3B8', fontStyle: 'italic'}}>Referencing standard differential medicine guidelines.</p>
                          )}
                          <p style={{fontSize: '0.85rem', color: '#94A3B8', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.75rem'}}>
                            {results?.disclaimer}
                          </p>
                        </div>

                        {/* 6. MASTER CLINICAL RECORD */}
                        <div className="box symptoms">
                          <h3><span className="icon">📋</span> 6. Master Clinical Summary</h3>

                          <table className="clinical-report-table">
                            <tbody>
                              <tr><td>Patient Name</td><td>{patientInfo.name}</td></tr>
                              <tr><td>Demographics</td><td>Age {patientInfo.age} | {patientInfo.gender}</td></tr>
                              <tr><td>Physiological Metrics</td><td>{patientInfo.bloodGroup !== 'Unspecified' ? patientInfo.bloodGroup : 'N/A'} | {patientInfo.height ? patientInfo.height + 'cm' : 'N/A'} | {patientInfo.weight ? patientInfo.weight + 'kg' : 'N/A'}</td></tr>
                              <tr><td>Anatomical Focus</td><td>{selectedRegion}</td></tr>
                              <tr><td>Chief Complaints</td><td style={{fontStyle: 'italic'}}>{results?.originalSymptoms || symptoms}</td></tr>
                              <tr><td>Documented History</td><td>{patientInfo.history || 'None Reported'}</td></tr>
                            </tbody>
                          </table>

                          {results?.links && results.links.length > 0 && (
                            <div className="box-links" style={{marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.5rem'}}>
                              <h4 style={{color: '#94A3B8', fontSize: '0.9rem', textTransform: 'uppercase', marginBottom: '1rem', letterSpacing: '1px'}}>Trusted Literature</h4>
                              {results.links.map((link, idx) => (
                                <a key={idx} href={link} target="_blank" rel="noopener noreferrer" style={{display: 'block', color: '#06B6D4', textDecoration: 'none', marginBottom: '0.5rem', fontWeight: 600}}>
                                  → {new URL(link).hostname.replace('www.', '')} Documentation ↗
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {!error && (
                  <button className="btn-pdf" onClick={handlePdfExport} disabled={isExportingPdf}>
                    <span>{isExportingPdf ? '⏳' : '📄'}</span> {isExportingPdf ? 'Preparing Medical Report PDF...' : 'Download Clinical Assessment (PDF)'}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </>
  );
}
