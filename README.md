# 🩺 MediScribe Clinic - AI Medical Symptom Checker & Health Report Generator

[![Live Demo](https://img.shields.io/badge/Live_Demo-Visit_App-0ea5e9?style=for-the-badge&logo=vercel)](https://your-live-link.vercel.app)
[![Built with Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Powered by Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?style=for-the-badge&logo=google)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](LICENSE)

An intelligent clinical decision-support and preliminary medical assessment platform. Built with **Next.js**, **React**, **Tailwind CSS**, and powered by **Google Gemini AI**, **MediScribe Clinic** transforms raw patient symptoms into structured, probabilistic assessments and printable clinical PDF reports.

> **⚠️ Medical Disclaimer:** MediScribe Clinic is designed for informational and educational support only. It does not provide definitive medical diagnoses, clinical prescriptions, or replace professional healthcare consultations. In emergencies, contact local emergency services immediately.

---

## 🌐 Live Application
- **Live Demo:** [https://your-live-link.vercel.app](https://your-live-link.vercel.app) *(Deploy on Vercel to update this link)*
- **Repository:** [https://github.com/Mansii22hhhhsd/MediScribe-Clinic](https://github.com/Mansii22hhhhsd/MediScribe-Clinic)

---

## 🌟 Key Features

- **📋 Structured Patient Profiling**: Capture essential clinical parameters including age, biological sex, BMI/vitals, and pre-existing medical conditions.
- **⚡ AI-Powered Clinical Analysis**: Leverages Google Gemini 2.5 Flash for rapid, multi-perspective differential diagnosis and probabilistic condition ranking.
- **💊 Symptom Relief & Care Guidance**: Suggests non-prescription options, lifestyle modifications, and critical warning signs (Red Flags).
- **📑 Doctor-Ready Clinical PDF**: Instant single-click export of structured reports formatted for medical handoffs and provider consultations.
- **📚 Verified Medical Literature**: Context-aware references referencing clinical authorities including Mayo Clinic, WebMD, and the NHS.
- **🛡️ Built-in Safety & Triage**: Flags urgency levels (Emergency, Urgent, Routine) with disclaimers throughout.

---

## 🛠️ Tech Stack & Architecture

- **Frontend & App Framework**: [Next.js](https://nextjs.org/) (App Router), React, Lucide Icons
- **Styling**: Tailwind CSS (Modern Glassmorphism UI)
- **AI Engine**: [Google Gemini 2.5 Flash API](https://ai.google.dev/) via `@google/genai`
- **PDF Generation**: Native browser print and formatted document generation
- **Python / Streamlit Support**: Dual support with `main.py` and `streamlit` for legacy deployments

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18.0 or higher)
- A Google Gemini API key ([Get your key from Google AI Studio](https://aistudio.google.com/))

### 1. Clone the Repository
```bash
git clone https://github.com/Mansii22hhhhsd/MediScribe-Clinic.git
cd "MediScribe Clinic"
```

### 2. Environment Setup
Create a `.env` file in the root directory:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

### 3. Installation & Local Development

#### Web Application (Next.js - Recommended)
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

### 🐍 Alternative: Streamlit Interface (Python)
If you wish to test the Python prototype interface:
```bash
# Install Python dependencies
pip install -r requirements.txt

# Run Streamlit
streamlit run main.py
```
Open the local URL generated in the terminal (usually `http://localhost:8501`).

---

## 🚢 Quick Deployment to Vercel (To Get Your Live Link)

1. Push this repository to your GitHub account.
2. Sign in to **[Vercel](https://vercel.com/)** with GitHub.
3. Click **"Add New..."** $\rightarrow$ **Project** and select `MediScribe-Clinic`.
4. Add your **Environment Variable**:
   - `GEMINI_API_KEY`: `your_gemini_api_key`
5. Click **Deploy**.
6. Replace `https://your-live-link.vercel.app` in this README with your deployed Vercel domain!

---

## 📄 License
This project is licensed under the [MIT License](LICENSE).
