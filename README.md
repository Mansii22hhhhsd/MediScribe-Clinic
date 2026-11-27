# 🩺 MediScribe - Medical Symptom Checker & PDF Report Generator

An AI-driven preliminary medical assessment assistant built with **Next.js**, **React**, **Google Gemini AI**, and **PDF Export** capabilities (also backwards-compatible with **Streamlit**).

---

## 🚀 Running the Application

### 1. Modern Web Application (Next.js - Recommended)
1. Ensure your `.env` file contains your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

### 2. Streamlit Web App (Python)
If you prefer running the original Streamlit interface:
1. Ensure dependencies are installed:
   ```bash
   pip install -r requirements.txt
   ```
2. Run the Streamlit app:
   ```bash
   streamlit run main.py
   ```
3. Open the local URL displayed in the terminal (usually `http://localhost:8501`).

---

## 🌟 Key Features
- **Patient Profile**: Demographics, biometrics, and medical history.
- **AI Symptom Assessment**: Powered by Gemini 2.5 Flash for high-speed, probabilistic condition insights.
- **OTC Recommendations & Safety Advice**: Clear suggestions and safety caveats.
- **Trusted Literature**: Context-aware links to reputable medical resources (Mayo Clinic, WebMD, NHS).
- **PDF Report Generation**: Instant exportable PDF report for doctor consultations.
- **Safety-First**: Non-diagnostic disclaimers throughout.
