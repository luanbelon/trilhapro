import { GoogleGenAI } from "@google/genai";
import { geminiModel, hasGeminiKey } from "@/lib/env";
import type { AiJsonRequest, AiJsonResponse, AiProvider } from "@/lib/ai/provider";

export class GeminiProvider implements AiProvider {
  name = "gemini";

  isConfigured(): boolean {
    return hasGeminiKey();
  }

  async generateJson(request: AiJsonRequest): Promise<AiJsonResponse> {
    if (!this.isConfigured()) {
      throw new Error("GEMINI_API_KEY não configurada.");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const model = geminiModel();
    const parts: Array<Record<string, unknown>> = [{ text: request.user }];
    if (request.pdfBytes) {
      parts.unshift({
        inlineData: {
          mimeType: request.pdfMimeType || "application/pdf",
          data: Buffer.from(request.pdfBytes).toString("base64"),
        },
      });
    }

    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: request.system,
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("O Gemini retornou uma resposta vazia.");
    }

    return {
      text,
      model,
      inputTokens: response.usageMetadata?.promptTokenCount ?? null,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? null,
    };
  }
}

export function getAiProvider(): AiProvider {
  return new GeminiProvider();
}
