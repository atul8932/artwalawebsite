export interface MediaAssetDTO {
  id: string;
  kind: 'IMAGE' | 'VIDEO';
  provider: string;
  url: string;
  originalName: string;
  mimeType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  createdAt: string;
  usedIn?: { label: string; section: string }[];
}
export type MediaKind = 'IMAGE' | 'VIDEO';
