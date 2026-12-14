exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    console.error("XATO: GEMINI_API_KEY topilmadi!");
    return { statusCode: 500, body: JSON.stringify({ error: "GEMINI_API_KEY topilmadi" }) };
  }

  try {
    const { action, text, language } = JSON.parse(event.body || "{}");
    if (!text || !text.trim()) {
      return { statusCode: 400, body: JSON.stringify({ error: "Matn bo'sh" }) };
    }

    const langNames = { uz: "O'zbek tili", en: "English", ru: "Русский язык" };
    const targetLang = langNames[language] || "O'zbek tili";

    let prompt = "";
    if (action === "analyze") {
      prompt = `Sen akademik yozuv bo'yicha ekspertsan. Quyidagi matnni (${targetLang}) imlo, grammatika, tinish belgilari va akademik uslub jihatidan tahlil qil.
Javobni FAQAT quyidagi JSON formatida qaytar (hech qanday qo'shimcha matn yoki markdown belgisiz):
{"issues": [{"category": "Xato turi", "original": "matndagi xato parcha", "problem": "qisqacha tushuntirish", "suggestion": "akademik to'g'ri varianti"}]}
Agar xato bo'lmasa: {"issues": []}

Matn:
${text}`;
    } else {
      prompt = `Sen akademik yozuv muharririsan. Quyidagi matnning (${targetLang}) asl mazmunini to'liq saqlagan holda, uni rasmiy, ilmiy va akademik uslubda qayta yoz (parafraz qil). Faqat tayyor parafraz qilingan matnni qaytar, izoh yozma:

${text}`;
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3 }
        })
      }
    );

    const data = await res.json();
    if (!res.ok) {
      console.error("GEMINI API XATOSI:", JSON.stringify(data));
      return { statusCode: 500, body: JSON.stringify({ error: data.error?.message || "Gemini API xatosi" }) };
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (action === "analyze") {
      const cleaned = rawText.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issues: parsed.issues || [] })
      };
    } else {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paraphrase: rawText.trim() })
      };
    }
  } catch (error) {
    console.error("SERVER XATOSI:", error.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Server xatosi", details: error.message })
    };
  }
};
