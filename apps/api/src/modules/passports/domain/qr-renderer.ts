export interface QrRenderer {
  render(text: string, format: 'svg' | 'png'): Promise<Buffer>;
}
