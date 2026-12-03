type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiContent = {
  role: "user" | "model";
  parts: GeminiPart[];
};

type CallGeminiJsonParams = {
  apiKey: string;
  model: string;
  contents: GeminiContent[];
  temperature?: number;
  timeoutMs?: number;
  contextLabel?: string;
};

export type CallGeminiJsonResult =
  | { ok: true; rawText: string }
  | { ok: false; status: number; error: string };

export async function callGeminiJson({
  apiKey,
  model,
  contents,
  temperature = 0.1,
  timeoutMs = 20_000,
  contextLabel = "layanan AI",
}: CallGeminiJsonParams): Promise<CallGeminiJsonResult> {
  const useVertexExpress =
    process.env.GEMINI_USE_VERTEX_EXPRESS?.trim().toLowerCase() === "true";
  const endpoint = useVertexExpress
    ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(
        model,
      )}:generateContent`
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent`;

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents,
        generationConfig: {
          temperature,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return {
      ok: false,
      status: 504,
      error: `Koneksi ke ${contextLabel} timeout atau terputus. Coba ulangi.`,
    };
  }

  if (!geminiResponse.ok) {
    const errJson = (await geminiResponse.json().catch(() => null)) as
      | { error?: { message?: string; status?: string } }
      | null;
    const upstreamMessage = (errJson?.error?.message ?? "").toLowerCase();

    if (geminiResponse.status === 429) {
      return {
        ok: false,
        status: 429,
        error: "Batas kuota AI sementara penuh. Coba beberapa saat lagi.",
      };
    }
    if (geminiResponse.status === 404) {
      return {
        ok: false,
        status: 502,
        error: "Model Gemini tidak tersedia. Cek pengaturan model di server.",
      };
    }
    if (
      geminiResponse.status === 403 &&
      (upstreamMessage.includes("free tier") || upstreamMessage.includes("billing"))
    ) {
      return {
        ok: false,
        status: 502,
        error: "Project API key belum mengaktifkan free tier atau billing Gemini API.",
      };
    }
    if (
      geminiResponse.status === 403 &&
      (upstreamMessage.includes("has not been used") || upstreamMessage.includes("disabled"))
    ) {
      return {
        ok: false,
        status: 502,
        error: "Layanan Gemini API belum diaktifkan di project Google Cloud untuk API key ini.",
      };
    }
    if (geminiResponse.status === 401 || geminiResponse.status === 403) {
      return {
        ok: false,
        status: 502,
        error: "GEMINI_API_KEY tidak valid atau belum memiliki izin model Gemini.",
      };
    }
    if (geminiResponse.status === 400) {
      return {
        ok: false,
        status: 502,
        error: `Permintaan ke ${contextLabel} tidak dapat diproses.`,
      };
    }
    return {
      ok: false,
      status: 502,
      error: `Gagal memproses permintaan ${contextLabel}. Silakan coba lagi.`,
    };
  }

  let responseJson: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  try {
    responseJson = (await geminiResponse.json()) as typeof responseJson;
  } catch {
    return {
      ok: false,
      status: 502,
      error: `Respons ${contextLabel} tidak dapat dibaca.`,
    };
  }

  const rawText =
    responseJson.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("\n") ?? "";

  return { ok: true, rawText };
}
