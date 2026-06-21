import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { question, datasetName, columns, sampleData, groqKey, mode = "sql", messages = [], model } = await request.json();

    if (mode !== "agent" && (!question || !question.trim())) {
      return Response.json({ error: "Question is required." }, { status: 400 });
    }

    const activeGroqKey = (groqKey && groqKey.trim()) || process.env.GROQ_API_KEY || process.env.NEXT_PUBLIC_GROQ_API_KEY;

    if (!activeGroqKey || !activeGroqKey.trim()) {
      return Response.json({ error: "Groq API key is required. Please configure it in Settings or set the GROQ_API_KEY environment variable." }, { status: 400 });
    }

    if (activeGroqKey === "gsk_xxxxxxxxxxxxxxxxxxxxxxxx") {
      return Response.json({ error: "Groq API key is set to the default placeholder. Please configure your actual Groq API key in Settings or set the GROQ_API_KEY environment variable." }, { status: 400 });
    }

    if (!activeGroqKey.startsWith("gsk_")) {
      return Response.json({ error: "Invalid Groq API key format. Groq API keys must start with 'gsk_'." }, { status: 400 });
    }

    // Format columns list for the LLM
    const columnsText = columns
      .map((col: any) => `- \`${col.name}\` (Type: ${col.type}): ${col.description || ""}`)
      .join("\n");

    // Format sample data for the LLM (up to 3 rows)
    const sampleDataText = sampleData && sampleData.length > 0 
      ? JSON.stringify(sampleData.slice(0, 3), null, 2)
      : "No sample data available.";

    let systemPrompt = "";

    if (mode === "agent") {
      systemPrompt = `You are a Senior Business Analyst and Cognitive Agent.
Your task is to solve the user's business question by running an autonomous ReAct reasoning loop.
The ReAct reasoning flow MUST follow this exact cycle:
Thought -> Action (Call Tool) -> Observation (Tool Output) -> Thought -> Final Answer.

You have access to the active dataset "${datasetName}" with this schema:
${columnsText}

Sample rows:
${sampleDataText}

You can call the following tools to investigate the data:
1. "executeSQL": Run a read-only SQL query against the active dataset. Use "?" as the table placeholder. Casing is case-sensitive. Arguments: { "sql": string }
2. "profileDataset": Run an in-depth data profile on columns, cardinality, fill rates, and correlations. Arguments: {}
3. "detectAnomalies": Scan for duplicate lines, Z-score outliers, and specific business rule violations. Arguments: {}
4. "runForecast": Project future values of a target numeric column. Arguments: { "metric": string, "forecastPeriods": number, "modelType": "ols" | "holt" | "hw" }
5. "generateExecutiveReport": Retrieve aggregated business recommendations, data health summary, and risks. Arguments: {}

CRITICAL RULES FOR REACTION LOOP:
- For "executeSQL", the table name in your query MUST always be "?" (e.g. SELECT * FROM ?). Double check the case-sensitive column names in the schema.
- You can execute tools multiple times in sequence to gather evidence before answering.
- If you need to execute a tool, return a JSON response with the "tool" field populated with the tool name and "finalAnswer" set to null.
- Once you have sufficient evidence, or if no further tools are needed, set "tool" to "none" and formulate your "finalAnswer".
- Your response MUST be a strict JSON object with this exact schema:
{
  "thought": "Your reasoning statement showing your thought process and what you intend to discover.",
  "tool": "executeSQL" | "profileDataset" | "detectAnomalies" | "runForecast" | "generateExecutiveReport" | "none",
  "toolInput": {
    // Dynamic key-values matching the arguments of the selected tool. Empty object if tool is "none".
  },
  "finalAnswer": {
    "summary": "Short business summary answering the user's inquiry.",
    "evidence": "Bullet points listing metrics and observations.",
    "risks": "Potential margin erosions, concentration patterns, or anomalies.",
    "recommendations": "Suggested operational next steps.",
    "confidence": "High" | "Medium" | "Low"
  } // Null if tool is NOT "none"
}

Do not include any conversational filler, markdown formatting (like \`\`\`json), or text outside of the JSON block. Return ONLY the JSON object.`;
    } else {
      systemPrompt = `You are a professional Data Analyst and SQL compiler. 
Your task is to translate a natural language question about a dataset into a valid SQL query.
The SQL query will be executed using AlaSQL (a client-side SQL engine).

Here is the schema of the dataset "${datasetName}":
${columnsText}

Here are some sample rows from the dataset to help you understand the data formatting (e.g. date format, categorical value options, text capitalization):
${sampleDataText}

CRITICAL RULES FOR SQL GENERATION:
1. The table name in the query MUST always be represented as a question mark (\`?\`). For example:
   - Correct: \`SELECT Product, SUM(Sales) FROM ? GROUP BY Product\`
   - Incorrect: \`SELECT Product, SUM(Sales) FROM sales_table GROUP BY Product\`
   - Incorrect: \`SELECT Product, SUM(Sales) FROM tech_store_sales GROUP BY Product\`
2. Use column names EXACTLY as they are defined in the schema. Casing is highly sensitive.
3. Use standard SQL commands and functions supported by AlaSQL/PostgreSQL (e.g., SELECT, FROM, WHERE, GROUP BY, ORDER BY, LIMIT, SUM, AVG, COUNT, ROUND, MAX, MIN, etc.).
4. For string comparisons, always use single quotes. E.g., \`Region = 'West'\` instead of \`Region = "West"\`.
5. If the natural language query asks for a trend over time, group by the date or time column.
6. Return a JSON response representing the translation.

You must return a JSON object with the following structure:
{
  "sql": "string", // The generated SQL query using ? as the table. If you cannot translate it into a valid SQL query, return an empty string.
  "explanation": "string" // A brief, 1-2 sentence business explanation of what the query calculates, or the reason why it cannot be translated.
}

Do not include any conversational filler, markdown formatting (like \`\`\`json), or text outside of the JSON block. Return ONLY the JSON object.`;
    }

    let apiMessages = [];
    if (mode === "agent" && messages && messages.length > 0) {
      apiMessages = [
        { role: "system", content: systemPrompt },
        ...messages.map((m: any) => ({
          role: m.role || (m.sender === "user" ? "user" : "assistant"),
          content: m.content || m.text
        }))
      ];
    } else {
      apiMessages = [
        { role: "system", content: systemPrompt },
        { role: "user", content: question },
      ];
    }

    let selectedModel = model || "llama-3.3-70b-versatile";
    let fallbackUsed = false;

    let groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${activeGroqKey.trim()}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: apiMessages,
        temperature: 0,
        response_format: { type: "json_object" },
      }),
    });

    if (groqResponse.status === 429 && selectedModel === "llama-3.3-70b-versatile") {
      selectedModel = "llama-3.1-8b-instant";
      fallbackUsed = true;

      groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${activeGroqKey.trim()}`,
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: apiMessages,
          temperature: 0,
          response_format: { type: "json_object" },
        }),
      });
    }

    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      let errorMessage = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        errorMessage = errorJson?.error?.message || errorText;
      } catch (e) {}
      return Response.json(
        { error: `Groq API Error: ${errorMessage}`, modelUsed: selectedModel, fallbackUsed },
        { status: groqResponse.status }
      );
    }

    const data = await groqResponse.json();
    const responseText = data.choices?.[0]?.message?.content;

    if (!responseText) {
      return Response.json({ error: "Empty response from Groq.", modelUsed: selectedModel, fallbackUsed }, { status: 500 });
    }

    try {
      const parsed = JSON.parse(responseText.trim());
      parsed.modelUsed = selectedModel;
      parsed.fallbackUsed = fallbackUsed;
      return Response.json(parsed);
    } catch (parseError) {
      return Response.json({
        sql: "",
        explanation: "Error parsing the AI response. Please try again.",
        rawResponse: responseText,
        modelUsed: selectedModel,
        fallbackUsed: fallbackUsed
      });
    }
  } catch (error: any) {
    return Response.json(
      { error: `Server Error: ${error.message || error}` },
      { status: 500 }
    );
  }
}

export async function GET() {
  const hasKey = !!(
    (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim() !== "" && process.env.GROQ_API_KEY !== "gsk_xxxxxxxxxxxxxxxxxxxxxxxx") || 
    (process.env.NEXT_PUBLIC_GROQ_API_KEY && process.env.NEXT_PUBLIC_GROQ_API_KEY.trim() !== "" && process.env.NEXT_PUBLIC_GROQ_API_KEY !== "gsk_xxxxxxxxxxxxxxxxxxxxxxxx")
  );
  return Response.json({ hasGroqKey: hasKey });
}
