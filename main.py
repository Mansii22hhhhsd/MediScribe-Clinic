import os
import tempfile
from dotenv import load_dotenv
import streamlit as st
from fpdf import FPDF

# Load Environment Variables
load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

TRUSTED_LINKS = [
    "https://www.mayoclinic.org",
    "https://www.webmd.com",
    "https://www.nhs.uk"
]

DISCLAIMER = (
    "\n\n[Disclaimer: This is NOT medical advice. Please consult a healthcare professional for a diagnosis.]\n"
)

def get_advice(symptoms: str) -> str:
    prompt = (
        f"A user describes the following symptoms: {symptoms}\n"
        "1. List the top 3 possible common medical conditions (not rare ones).\n"
        "2. For each, provide a brief explanation in simple language.\n"
        "3. Offer one general safety tip for the user.\n"
        "4. Remind the user to consult a doctor. Do not give a diagnosis.\n"
        "5. Format with numbered list and bullet points."
    )
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-2.5-flash")
            response = model.generate_content(prompt)
            return response.text
        except Exception as e:
            return f"Error contacting Gemini API: {e}"
    elif OPENAI_API_KEY:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=OPENAI_API_KEY)
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=400,
                temperature=0.5
            )
            return response.choices[0].message.content
        except Exception as e:
            return f"Error contacting OpenAI: {e}"
    else:
        return "Error: No API key found. Please add GEMINI_API_KEY or OPENAI_API_KEY in your .env file."

def get_links(symptoms: str):
    keywords = {
        "cough": "https://www.mayoclinic.org/diseases-conditions/cough/symptoms-causes/syc-20351310",
        "fever": "https://www.webmd.com/children/fever-causes-symptoms-treatments",
        "headache": "https://www.nhs.uk/conditions/headaches/",
        "stomach": "https://www.mayoclinic.org/symptoms/abdominal-pain/basics/when-to-see-doctor/sym-20050728",
        "rash": "https://www.webmd.com/skin-problems-and-treatments/guide/common-childhood-skin-problems"
    }
    links = set()
    for word, link in keywords.items():
        if word in symptoms.lower():
            links.add(link)
    if links:
        return list(links)
    return TRUSTED_LINKS

def export_to_pdf(symptoms, advice, links):
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Arial", size=12)
    pdf.cell(200, 10, txt="Symptom Check Report", ln=1, align='C')
    pdf.ln(4)
    pdf.set_font("Arial", size=11)
    safe_symptoms = symptoms.encode('latin-1', 'replace').decode('latin-1')
    safe_advice = advice.encode('latin-1', 'replace').decode('latin-1')
    pdf.multi_cell(0, 8, txt=f"Symptoms: {safe_symptoms}\n")
    pdf.multi_cell(0, 8, txt=f"Advice:\n{safe_advice}\n")
    pdf.multi_cell(0, 8, txt="Trusted Links:")
    for link in links:
        pdf.cell(0, 8, txt=link, ln=1, link=link)
    pdf.ln(2)
    pdf.set_font("Arial", style='I', size=9)
    pdf.multi_cell(0, 7, txt=DISCLAIMER)
    temp = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
    pdf.output(temp.name)
    return temp.name

st.set_page_config(page_title="Medical Symptom Checker", page_icon="🩺", layout="centered")

st.title("🩺 Medical Symptom Checker & PDF Export")
st.write("Describe your symptoms and receive AI-generated, general advice plus trusted resource links. You can also download your result as a PDF report.")
st.warning(DISCLAIMER)

symptoms = st.text_area("Enter your symptoms here:")

if st.button("Check Symptoms"):
    if symptoms.strip() == "":
        st.error("Please enter your symptoms.")
    else:
        with st.spinner("Thinking..."):
            advice = get_advice(symptoms)
            links = get_links(symptoms)
        st.subheader("AI-Generated Advice")
        st.markdown(advice)
        st.subheader("Trusted Links")
        for l in links:
            st.markdown(f"- [{l}]({l})")
        st.info(DISCLAIMER)
        try:
            pdf_path = export_to_pdf(symptoms, advice, links)
            with open(pdf_path, "rb") as f:
                st.download_button(
                    label="Download PDF Report",
                    data=f.read(),
                    file_name="symptom_report.pdf",
                    mime="application/pdf"
                )
        except Exception as e:
            st.warning(f"Could not generate PDF: {e}")
