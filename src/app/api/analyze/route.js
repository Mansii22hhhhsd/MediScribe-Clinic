import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { retrieve } from '../../lib/rag';
import { checkRedFlags, checkMissingInfo, checkOutput, DISCLAIMER } from '../../lib/safety';

const TRUSTED_LINKS = [
    "https://www.mayoclinic.org",
    "https://www.webmd.com",
    "https://www.nhs.uk"
];

function getLinks(symptoms) {
    const keywords = {
        "cough": "https://www.mayoclinic.org/diseases-conditions/cough/symptoms-causes/syc-20351310",
        "fever": "https://www.webmd.com/children/fever-causes-symptoms-treatments",
        "headache": "https://www.nhs.uk/conditions/headaches/",
        "stomach": "https://www.mayoclinic.org/symptoms/abdominal-pain/basics/when-to-see-doctor/sym-20050728",
        "rash": "https://www.webmd.com/skin-problems-and-treatments/guide/common-childhood-skin-problems",
        "chest": "https://www.mayoclinic.org/diseases-conditions/angina/symptoms-causes/syc-20369373"
    };
    const links = new Set();
    const lowerSymptoms = (symptoms || '').toLowerCase();
    for (const [word, link] of Object.entries(keywords)) {
        if (lowerSymptoms.includes(word)) {
            links.add(link);
        }
    }
    return links.size > 0 ? Array.from(links) : TRUSTED_LINKS;
}

export async function POST(req) {
    try {
        const body = await req.json();
        const { symptoms, patientInfo, selectedRegion, followUpAnswers } = body;

        if (!symptoms) {
            return NextResponse.json({ error: 'Symptoms are required' }, { status: 400 });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        const links = getLinks(symptoms);

        if (!apiKey || apiKey.includes('your_gemini_api_key_here')) {
            return NextResponse.json({
                error: "Please grab your free key from https://aistudio.google.com and paste it into your .env file."
            }, { status: 401 });
        }

        // Safety checks (Red flags & missing info)
        const urgent = checkRedFlags(symptoms);
        const warnings = checkMissingInfo(patientInfo, symptoms);

        // Retrieve relevant knowledge snippets
        let retrievedSources = [];
        let clinicalContext = "";
        try {
            const queryForSearch = `${selectedRegion ? `Anatomical region: ${selectedRegion}. ` : ''}${symptoms}`;
            const ragResult = await retrieve(apiKey, queryForSearch, 3);
            if (ragResult && ragResult.chunks) {
                retrievedSources = ragResult.chunks.map(chunk => ({
                    title: chunk.title,
                    snippet: chunk.text,
                    url: chunk.url
                }));
                clinicalContext = `\nVerified Medical Evidence & Clinical Guidelines:\n` +
                    ragResult.chunks.map((c, i) => `[Evidence ${i + 1}] ${c.title}: ${c.text}`).join('\n') +
                    `\n\n`;
            }
        } catch (ragErr) {
            console.error("Clinical retrieval fallback:", ragErr);
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            generationConfig: {
                responseMimeType: "application/json"
            }
        });

        let patientContext = "";
        if (patientInfo) {
            patientContext = `Patient Demographics:\n- Name: ${patientInfo.name || 'Confidential'}\n- Age: ${patientInfo.age || 'Unknown'}\n- Gender: ${patientInfo.gender || 'Unknown'}\n- Blood Group: ${patientInfo.bloodGroup || 'Unknown'}\n- Height: ${patientInfo.height ? patientInfo.height + ' cm' : 'Unknown'}\n- Weight: ${patientInfo.weight ? patientInfo.weight + ' kg' : 'Unknown'}\n- Past Medical History / Known Conditions: ${patientInfo.history || 'None reported'}\n`;
        }
        if (selectedRegion) {
            patientContext += `- Primary Affected Body Region: ${selectedRegion}\n`;
        }
        if (followUpAnswers && Object.keys(followUpAnswers).length > 0) {
            patientContext += `\nPatient's Follow-up Clarifications:\n` +
                Object.entries(followUpAnswers).map(([q, a]) => `- Question: ${q} | Patient Answer: ${a}`).join('\n') + '\n';
        }
        patientContext += `\nPlease factor these demographics, body region, clarifications, and medical history into your probabilistic analysis.\n\n`;

        const prompt = `${patientContext}${clinicalContext}A patient describes the following symptoms: ${symptoms}
You are an expert AI clinical diagnostic assistant. You MUST return your response as a raw JSON object with exactly these keys:
- "triage": An object with:
    - "level": Exactly one of "EMERGENCY", "URGENT", or "ROUTINE"
    - "label": Short clinical phrase, e.g. "Emergency Care Required (Call 911 / Go to ER)", "Urgent Clinic Consultation (Within 24-48 Hours)", or "Routine / Home Self-Care"
    - "action": 1-2 sentence immediate advice for where and when to seek care.
    - "color": Hex color code ("#EF4444" for EMERGENCY, "#F59E0B" for URGENT, "#10B981" for ROUTINE)
- "summary": A string providing a concise medical summary of the patient's presentation and reported symptoms.
- "conditions": A string listing the top 3 possible common medical conditions formatted as a numbered markdown string with double line breaks: "1. **Condition Name**: Description \\n\\n 2. **Condition Name**: Description"
- "factors": A string listing supporting clinical factors, risk factors, or symptom correlations explaining why these conditions were considered. MUST be a single string formatted with markdown bullets ("* Factor description\\n\\n* Factor description"). DO NOT return an array.
- "prescription": A string suggesting over-the-counter (OTC) medications and home care measures. MUST be a single string formatted with markdown bullets. DO NOT return an array.
- "advice": A string offering safety advice, next steps, red flags to watch for, and a reminder to consult a doctor. MUST be a single string formatted with markdown bullets ("* Advice point"). DO NOT return an array.
- "specialist": An object with:
    - "type": Recommended medical specialist (e.g. "Cardiologist", "Pulmonologist", "General Physician / Internist", "Gastroenterologist", "Neurologist", "Dermatologist")
    - "reason": 1 sentence explaining why this specialist is appropriate.
    - "searchQuery": URL-encoded search query for Google Maps (e.g., "Cardiologist+near+me")
- "followUpQuestions": An array of 2 to 3 concise diagnostic follow-up questions that a doctor would ask to narrow down the differential diagnosis.

Do not wrap the JSON in Markdown code blocks like \`\`\`json. Return only the raw JSON. Do not output anything else.`;

        const result = await model.generateContent(prompt);
        let textResult = result.response.text().trim();

        textResult = textResult.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

        let aiData;
        try {
            aiData = JSON.parse(textResult);
        } catch (e) {
            const start = textResult.indexOf('{');
            const end = textResult.lastIndexOf('}');
            if (start !== -1 && end !== -1 && end > start) {
                try {
                    aiData = JSON.parse(textResult.substring(start, end + 1));
                } catch (innerErr) {
                    console.error("Failed to parse extracted JSON: ", textResult);
                    throw new Error("Failed to parse AI medical response into structured format. Please try again.");
                }
            } else {
                console.error("Failed to parse JSON: ", textResult);
                throw new Error("Failed to parse AI medical response into structured format. Please try again.");
            }
        }

        // Normalize string fields in case Gemini returned an array
        ['summary', 'conditions', 'factors', 'prescription', 'advice'].forEach(key => {
            if (Array.isArray(aiData[key])) {
                aiData[key] = aiData[key].map(item => `* ${item}`).join('\n\n');
            } else if (typeof aiData[key] !== 'string') {
                aiData[key] = String(aiData[key] || '');
            }
        });

        const combinedText = `${aiData.conditions || ''} ${aiData.prescription || ''} ${aiData.advice || ''}`;
        const outputIssues = checkOutput(combinedText);

        return NextResponse.json({
            ...aiData,
            links,
            sources: retrievedSources,
            urgent,
            warnings,
            outputIssues,
            disclaimer: DISCLAIMER
        });
    } catch (error) {
        console.error('API Error:', error);
        return NextResponse.json({ error: error.message || 'An error occurred during analysis' }, { status: 500 });
    }
}
