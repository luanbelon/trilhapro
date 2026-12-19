export type AiJsonRequest = {
  system: string;
  user: string;
  pdfBytes?: Uint8Array;
  pdfMimeType?: string;
};

export type AiJsonResponse = {
  text: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
};

export interface AiProvider {
  name: string;
  isConfigured(): boolean;
  generateJson(request: AiJsonRequest): Promise<AiJsonResponse>;
}
