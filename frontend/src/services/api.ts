import axios from 'axios';
import { Specification, SpecificationDetail, SearchResult } from '../types';

const api = axios.create({
  baseURL: 'http://localhost:8000/api',
});

export async function uploadPdf(file: File): Promise<Specification> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/specifications/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function listSpecifications(): Promise<Specification[]> {
  const response = await api.get('/specifications/');
  return response.data;
}

export async function getSpecification(id: string): Promise<SpecificationDetail> {
  const response = await api.get(`/specifications/${id}`);
  return response.data;
}

export async function getSpecificationStatus(
  id: string
): Promise<{ status: string; progress?: string; error_message?: string; requirement_count: number }> {
  const response = await api.get(`/specifications/${id}/status`);
  return response.data;
}

export async function searchInPdf(id: string, text: string): Promise<SearchResult[]> {
  const response = await api.get(`/specifications/${id}/search`, {
    params: { text },
  });
  return response.data.results;
}

export async function deleteSpecification(id: string): Promise<void> {
  await api.delete(`/specifications/${id}`);
}

export function getPdfUrl(id: string): string {
  return `http://localhost:8000/api/specifications/${id}/pdf`;
}
